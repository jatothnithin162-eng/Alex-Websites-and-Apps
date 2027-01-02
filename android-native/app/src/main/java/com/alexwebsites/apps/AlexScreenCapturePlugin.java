package com.alexwebsites.apps;

import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import androidx.activity.result.ActivityResult;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

@CapacitorPlugin(name = "AlexScreenCapture")
public class AlexScreenCapturePlugin extends Plugin {
    private MediaProjection projection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private long lastFrameAt = 0;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void startCapture(PluginCall call) {
        if (projection != null) {
            call.resolve();
            return;
        }
        MediaProjectionManager manager = (MediaProjectionManager) getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        startActivityForResult(call, manager.createScreenCaptureIntent(), "screenCapturePermissionResult");
    }

    @ActivityCallback
    private void screenCapturePermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK || result.getData() == null) {
            call.reject("Screen capture permission was not granted.");
            return;
        }
        try {
            MediaProjectionManager manager = (MediaProjectionManager) getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            projection = manager.getMediaProjection(result.getResultCode(), result.getData());
            if (projection == null) throw new IllegalStateException("Android did not create a screen projection.");
            DisplayMetrics metrics = new DisplayMetrics();
            WindowManager wm = (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
            wm.getDefaultDisplay().getRealMetrics(metrics);
            int width = Math.min(metrics.widthPixels, 1280);
            int height = Math.max(1, Math.round((float) metrics.heightPixels * width / Math.max(1, metrics.widthPixels)));
            int density = metrics.densityDpi;
            imageReader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 3);
            imageReader.setOnImageAvailableListener(reader -> {
                Image image = null;
                try {
                    image = reader.acquireLatestImage();
                    if (image == null) return;
                    long now = System.currentTimeMillis();
                    if (now - lastFrameAt < 1200) return;
                    lastFrameAt = now;
                    Image.Plane plane = image.getPlanes()[0];
                    ByteBuffer buffer = plane.getBuffer();
                    int pixelStride = plane.getPixelStride();
                    int rowStride = plane.getRowStride();
                    int rowPadding = rowStride - pixelStride * width;
                    int paddedWidth = width + Math.max(0, rowPadding / Math.max(1, pixelStride));
                    Bitmap padded = Bitmap.createBitmap(paddedWidth, height, Bitmap.Config.ARGB_8888);
                    padded.copyPixelsFromBuffer(buffer);
                    Bitmap frame = Bitmap.createBitmap(padded, 0, 0, width, height);
                    padded.recycle();
                    ByteArrayOutputStream output = new ByteArrayOutputStream();
                    frame.compress(Bitmap.CompressFormat.JPEG, 68, output);
                    frame.recycle();
                    String base64 = android.util.Base64.encodeToString(output.toByteArray(), android.util.Base64.NO_WRAP);
                    JSObject payload = new JSObject();
                    payload.put("data", base64);
                    payload.put("width", width);
                    payload.put("height", height);
                    notifyListeners("frame", payload);
                } catch (Exception ignored) {
                } finally {
                    if (image != null) image.close();
                }
            }, mainHandler);
            projection.registerCallback(new MediaProjection.Callback() {
                @Override public void onStop() {
                    projection = null;
                    releaseDisplayResources();
                }
            }, mainHandler);
            virtualDisplay = projection.createVirtualDisplay("AlexScreenCapture", width, height, density,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, imageReader.getSurface(), null, mainHandler);
            call.resolve();
        } catch (Exception e) {
            stopInternal();
            call.reject("Could not start Android screen capture: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopCapture(PluginCall call) {
        stopInternal();
        call.resolve();
    }

    private void releaseDisplayResources() {
        if (virtualDisplay != null) { virtualDisplay.release(); virtualDisplay = null; }
        if (imageReader != null) { imageReader.close(); imageReader = null; }
    }

    private void stopInternal() {
        MediaProjection current = projection;
        projection = null;
        releaseDisplayResources();
        if (current != null) current.stop();
    }

    @Override
    protected void handleOnDestroy() {
        stopInternal();
        super.handleOnDestroy();
    }
}
