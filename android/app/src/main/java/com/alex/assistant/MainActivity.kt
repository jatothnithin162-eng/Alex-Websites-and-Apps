package com.alex.assistant

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.Locale

class MainActivity : Activity(), TextToSpeech.OnInitListener {
    private var tts: TextToSpeech? = null
    private lateinit var prompt: EditText
    private lateinit var status: TextView
    private var ttsReady = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(8, 11, 17)
        window.navigationBarColor = android.graphics.Color.rgb(8, 11, 17)
        tts = TextToSpeech(this, this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 34, 24, 24)
            setBackgroundColor(android.graphics.Color.rgb(8, 11, 17))
        }
        val scroll = ScrollView(this)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }
        val brand = TextView(this).apply {
            text = "A L E X"
            textSize = 13f
            letterSpacing = 0.28f
            setTextColor(0xFF91BFFF.toInt())
        }
        val title = TextView(this).apply {
            text = "Your Android assistant"
            textSize = 28f
            setTextColor(0xFFF3F6FB.toInt())
            gravity = Gravity.CENTER
            setPadding(0, 24, 0, 8)
        }
        val subtitle = TextView(this).apply {
            text = "Talk to Alex. Voice features are in the first development stage."
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(0xFFA3B1C4.toInt())
            setPadding(0, 0, 0, 24)
        }
        status = TextView(this).apply {
            text = "Ready when you are."
            textSize = 14f
            setTextColor(0xFF8AD9B4.toInt())
            setPadding(0, 10, 0, 18)
        }
        prompt = EditText(this).apply {
            hint = "Type a message for Alex…"
            textSize = 16f
            setTextColor(0xFFF3F6FB.toInt())
            setHintTextColor(0xFF8190A5.toInt())
            setPadding(16, 14, 16, 14)
            setBackgroundColor(0xFF172335.toInt())
            minHeight = 58
        }
        val listen = makeButton("🎙  Speak to Alex") { startVoiceInput() }
        val respond = makeButton("Speak typed text") {
            val text = prompt.text.toString().trim()
            if (text.isNotEmpty()) speak(text) else status.text = "Type something first."
        }
        val note = TextView(this).apply {
            text = "This is an early foundation build. Phone automation, always-listening wake word, screen access and AI backend are not enabled yet. They will be added only with clear permissions and testing."
            textSize = 12f
            setTextColor(0xFFA3B1C4.toInt())
            setPadding(0, 26, 0, 20)
        }

        content.addView(brand)
        content.addView(title)
        content.addView(subtitle)
        content.addView(status)
        content.addView(prompt, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ))
        content.addView(listen, matchWidth())
        content.addView(respond, matchWidth())
        content.addView(note)
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        setContentView(root)
    }

    private fun matchWidth() = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = 12 }

    private fun makeButton(label: String, action: () -> Unit) =
        Button(this).apply {
            text = label
            textSize = 15f
            setOnClickListener { action() }
        }

    private fun startVoiceInput() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak to Alex")
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag())
        }
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(intent, REQUEST_SPEECH)
        } catch (_: Exception) {
            status.text = "Speech recognition is unavailable on this device."
        }
    }

    @Deprecated("Uses the system speech recognition activity for broad Android compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_SPEECH && resultCode == RESULT_OK) {
            val spoken = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spoken.isNullOrBlank()) {
                prompt.setText(spoken)
                status.text = "Voice captured. Review it before continuing."
            }
        }
    }

    private fun speak(text: String) {
        if (ttsReady) {
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "alex-response")
            status.text = "Alex is speaking."
        } else {
            status.text = "Voice engine is starting. Try again shortly."
        }
    }

    override fun onInit(result: Int) {
        ttsReady = result == TextToSpeech.SUCCESS
        if (ttsReady) {
            tts?.language = Locale.getDefault()
            status.text = "Voice engine ready."
        } else {
            status.text = "Text-to-speech is not available."
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    companion object {
        private const val REQUEST_SPEECH = 4101
    }
}
