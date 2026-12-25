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
    private lateinit var languageStatus: TextView
    private var ttsReady = false
    private var selectedLanguage = "en"

    private val languageLocales = mapOf(
        "te" to Locale.forLanguageTag("te-IN"),
        "en" to Locale.forLanguageTag("en-IN"),
        "hi" to Locale.forLanguageTag("hi-IN")
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(8, 11, 17)
        window.navigationBarColor = android.graphics.Color.rgb(8, 11, 17)
        selectedLanguage = getSharedPreferences("alex_settings", MODE_PRIVATE)
            .getString("language", "en") ?: "en"
        tts = TextToSpeech(this, this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(24, 34, 24, 24)
            setBackgroundColor(0xFF080B11.toInt())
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
            text = "Choose your language, then speak or type to Alex."
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(0xFFA3B1C4.toInt())
            setPadding(0, 0, 0, 20)
        }
        val languageLabel = TextView(this).apply {
            text = "ASSISTANT LANGUAGE"
            textSize = 11f
            letterSpacing = 0.12f
            setTextColor(0xFF91BFFF.toInt())
            setPadding(0, 8, 0, 8)
        }
        languageStatus = TextView(this).apply {
            textSize = 13f
            setTextColor(0xFFA3B1C4.toInt())
            setPadding(0, 4, 0, 12)
        }
        status = TextView(this).apply {
            text = "Ready when you are."
            textSize = 14f
            setTextColor(0xFF8AD9B4.toInt())
            setPadding(0, 12, 0, 18)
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

        content.addView(brand)
        content.addView(title)
        content.addView(subtitle)
        content.addView(languageLabel)
        val languageRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        languageRow.addView(makeButton("తెలుగు") { setLanguage("te") }, equalWeight())
        languageRow.addView(makeButton("English") { setLanguage("en") }, equalWeight())
        languageRow.addView(makeButton("हिन्दी") { setLanguage("hi") }, equalWeight())
        content.addView(languageRow, matchWidth())
        content.addView(languageStatus)
        content.addView(status)
        content.addView(prompt, matchWidth())
        content.addView(makeButton("🎙  Speak to Alex") { startVoiceInput() }, matchWidth())
        content.addView(makeButton("Speak typed text") {
            val text = prompt.text.toString().trim()
            if (text.isNotEmpty()) speak(text) else status.text = "Type something first."
        }, matchWidth())
        val note = TextView(this).apply {
            text = "Stage 2: language selection, voice input and spoken text. Alex does not yet understand or execute commands; phone control, wake-word listening, screen access and AI responses are future stages."
            textSize = 12f
            setTextColor(0xFFA3B1C4.toInt())
            setPadding(0, 26, 0, 20)
        }
        content.addView(note)
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        setContentView(root)
        refreshLanguageLabel()
    }

    private fun matchWidth() = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
    ).apply { topMargin = 10 }

    private fun equalWeight() = LinearLayout.LayoutParams(0,
        ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginStart = 3
        marginEnd = 3
    }

    private fun makeButton(label: String, action: () -> Unit) =
        Button(this).apply {
            text = label
            textSize = 14f
            setOnClickListener { action() }
        }

    private fun setLanguage(language: String) {
        selectedLanguage = language
        getSharedPreferences("alex_settings", MODE_PRIVATE).edit()
            .putString("language", language).apply()
        refreshLanguageLabel()
        applyTtsLanguage()
        status.text = when (language) {
            "te" -> "భాష తెలుగులోకి మార్చబడింది."
            "hi" -> "भाषा हिन्दी में बदल दी गई है।"
            else -> "Language changed to English."
        }
    }

    private fun refreshLanguageLabel() {
        languageStatus.text = "Selected: " + when (selectedLanguage) {
            "te" -> "తెలుగు"
            "hi" -> "हिन्दी"
            else -> "English"
        } + " · saved on this device"
    }

    private fun startVoiceInput() {
        val locale = languageLocales[selectedLanguage] ?: Locale.getDefault()
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, when (selectedLanguage) {
                "te" -> "Alexతో తెలుగులో మాట్లాడండి"
                "hi" -> "Alex से हिन्दी में बात करें"
                else -> "Speak to Alex"
            })
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale.toLanguageTag())
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, locale.toLanguageTag())
        }
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(intent, REQUEST_SPEECH)
        } catch (_: Exception) {
            status.text = "Speech recognition is unavailable. Check your device speech service."
        }
    }

    @Deprecated("Uses the system speech recognition activity for broad Android compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_SPEECH && resultCode == RESULT_OK) {
            val spoken = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spoken.isNullOrBlank()) {
                prompt.setText(spoken)
                status.text = when (selectedLanguage) {
                    "te" -> "వాయిస్ అందింది. కొనసాగించే ముందు పరిశీలించండి."
                    "hi" -> "आवाज़ मिल गई। आगे बढ़ने से पहले जाँच लें।"
                    else -> "Voice captured. Review it before continuing."
                }
            }
        }
    }

    private fun applyTtsLanguage() {
        val locale = languageLocales[selectedLanguage] ?: Locale.getDefault()
        val result = tts?.setLanguage(locale)
        if (result == TextToSpeech.LANG_MISSING_DATA ||
            result == TextToSpeech.LANG_NOT_SUPPORTED) {
            status.text = "Selected voice is not installed or supported. Install it in Android text-to-speech settings."
        }
    }

    private fun speak(text: String) {
        if (ttsReady) {
            applyTtsLanguage()
            tts?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "alex-response")
            status.text = "Alex is speaking."
        } else {
            status.text = "Voice engine is starting. Try again shortly."
        }
    }

    override fun onInit(result: Int) {
        ttsReady = result == TextToSpeech.SUCCESS
        if (ttsReady) {
            applyTtsLanguage()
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
