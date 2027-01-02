package com.alexwebsites.apps;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(AlexScreenCapturePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
