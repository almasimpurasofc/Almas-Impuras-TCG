package com.almasimpuras.forja;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // sem a barra de rolagem nativa do Android no canto direito: a Forja desenha a sua (js/rolagem.js)
        WebView w = getBridge() != null ? getBridge().getWebView() : null;
        if (w != null) {
            w.setVerticalScrollBarEnabled(false);
            w.setHorizontalScrollBarEnabled(false);
        }
    }
}
