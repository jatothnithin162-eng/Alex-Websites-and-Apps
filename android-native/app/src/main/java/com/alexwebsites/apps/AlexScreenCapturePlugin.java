package com.alexwebsites.apps;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

@CapacitorPlugin(name = "AlexScreenCapture")
public class AlexScreenCapturePlugin extends Plugin {
    private MediaProjection projection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private long lastFrameAt = 0;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private AlexScreenCaptureService captureService;
    private boolean serviceBound = false;
    private PluginCall pendingCaptureCall;
    private int pendingResultCode;
    private Intent pendingProjectionData;

    private final ServiceConnection serviceConnection = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName name, IBinder binder) {
            captureService = ((AlexScreenCaptureService.LocalBinder) binder).getService();
            serviceBound = true;
            PluginCall call = pendingCaptureCall;
            Intent data = pendingProjectionData;
            int resultCode = pendingResultCode;
            pendingCaptureCall = null;
            pendingProjectionData = null;
            if (call != null) startProjection(call, resultCode, data);
        }
        @Override public void onServiceDisconnected(ComponentName name) {
            captureService = null;
            serviceBound = false;
            stopInternal();
        }
    };

    @PluginMethod
    public void startCapture(PluginCall call) {
        if (projection != null) { call.resolve(); return; }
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
            pendingCaptureCall = call;
            pendingResultCode = result.getResultCode();
            pendingProjectionData = result.getData();
            Intent serviceIntent = new Intent(getContext(), AlexScreenCaptureService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getContext().startForegroundService(serviceIntent);
            else getContext().startService(serviceIntent);
            if (!getContext().bindService(serviceIntent, serviceConnection, Context.BIND_AUTO_CREATE)) {
                throw new IllegalStateException("Could not bind the screen capture foreground service.");
            }
        } catch (Exception e) {
            pendingCaptureCall = null;
            pendingProjectionData = null;
            stopInternal();
            call.reject("Could not start Android screen capture service: " + e.getMessage());
        }
    }

    private void startProjection(PluginCall call, int resultCode, Intent data) {
        try {
            MediaProjectionManager manager = (MediaProjectionManager) getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            projection = manager.getMediaProjection(resultCode, data);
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
                    JSObject payload = new JSObject();
                    payload.put("data", android.util.Base64.encodeToString(output.toByteArray(), android.util.Base64.NO_WRAP));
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
                    releaseForegroundService();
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

    private void releaseForegroundService() {
        if (captureService != null) {
            captureService.stopCapture();
        } else {
            // Also stop a started foreground service if binding failed or was interrupted.
            getContext().stopService(new Intent(getContext(), AlexScreenCaptureService.class));
        }
        if (serviceBound) {
            try { getContext().unbindService(serviceConnection); } catch (Exception ignored) {}
        }
        serviceBound = false;
        captureService = null;
    }

    private void stopInternal() {
        MediaProjection current = projection;
        projection = null;
        releaseDisplayResources();
        if (current != null) current.stop();
        releaseForegroundService();
    }

    @Override
    protected void handleOnDestroy() {
        stopInternal();
        super.handleOnDestroy();
    }
}
