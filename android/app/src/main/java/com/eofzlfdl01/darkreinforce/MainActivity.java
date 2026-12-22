package com.eofzlfdl01.darkreinforce;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // 뒤로 가기: 게임(src/ui/back.ts)이 열린 창을 닫고, 닫을 게 없어 "exit" 를 주면 앱을 내린다
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("window.__onBack ? window.__onBack() : 'exit'", (v) -> {
                    if (v != null && v.contains("exit")) moveTaskToBack(true);
                });
            }
        });
    }
}
