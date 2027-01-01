package town.capsule.app.ui.screens.browser

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import town.capsule.app.di.AppContainer
import town.capsule.app.gemini.GeminiResponse
import town.capsule.app.gemini.GeminiUrl
import town.capsule.app.gemini.GemtextLine
import town.capsule.app.gemini.GemtextParser
import town.capsule.app.gemini.LinkResolver
import town.capsule.app.gemini.PinMode
import java.net.URLEncoder

sealed interface BrowserState {
    data object Idle : BrowserState
    data class Loading(val url: String) : BrowserState
    data class Text(val url: String, val mime: String, val lines: List<GemtextLine>, val notice: String? = null) : BrowserState
    data class Binary(val url: String, val mime: String, val bytes: ByteArray) : BrowserState
    data class Failed(val url: String, val status: Int, val message: String) : BrowserState
}

sealed interface PinDialog {
    data class NewHost(val host: String, val fingerprint: String, val url: String) : PinDialog
    data class Mismatch(val host: String, val pinned: String, val presented: String, val url: String) : PinDialog
}

data class InputPrompt(val url: String, val prompt: String, val sensitive: Boolean)

class BrowserViewModel(
    private val container: AppContainer,
    private val savedState: SavedStateHandle,
) : ViewModel() {

    private val _state = MutableStateFlow<BrowserState>(BrowserState.Idle)
    val state: StateFlow<BrowserState> = _state.asStateFlow()

    private val _dialog = MutableStateFlow<PinDialog?>(null)
    val dialog: StateFlow<PinDialog?> = _dialog.asStateFlow()

    private val _input = MutableStateFlow<InputPrompt?>(null)
    val input: StateFlow<InputPrompt?> = _input.asStateFlow()

    private val _address = MutableStateFlow("")
    val address: StateFlow<String> = _address.asStateFlow()

    private val history: ArrayDeque<String> = savedState.get<StringArrayList>(KEY_HISTORY)
        ?.toCollection(ArrayDeque()) ?: ArrayDeque()

    private var job: Job? = null

    val canGoBack: Boolean get() = history.size > 1

    fun start(raw: String) {
        if (raw.isBlank()) return
        if (history.isEmpty()) history.addLast(raw)
        open(raw)
    }

    fun submitAddress(raw: String) {
        val normalized = if (raw.startsWith("gemini://")) raw else "gemini://${raw.trim()}"
        navigate(normalized)
    }

    fun onLink(target: String) {
        val base = GeminiUrl.parse(currentUrl() ?: return) ?: return
        val next = LinkResolver.resolve(base, target) ?: run { externalTarget.value = target; return }
        navigate(next.render())
    }

    val externalTarget = MutableStateFlow<String?>(null)

    fun onExternalHandled() { externalTarget.value = null }

    fun back(): Boolean {
        if (history.size <= 1) return false
        history.removeLast()
        open(history.last(), record = false)
        return true
    }

    fun reload() { currentUrl()?.let { open(it, record = false) } }

    private fun navigate(url: String) {
        history.addLast(url)
        trimHistory()
        open(url)
    }

    private fun open(url: String, record: Boolean = true, mode: PinMode = PinMode.ASK, hops: Int = 0) {
        job?.cancel()
        _address.value = url
        _state.value = BrowserState.Loading(url)
        job = viewModelScope.launch {
            val parsed = GeminiUrl.parse(url) ?: run {
                _state.value = BrowserState.Failed(url, 0, "Not a gemini:// address")
                return@launch
            }
            when (val r = container.gemini.fetch(parsed, mode)) {
                is GeminiResponse.CertPrompt -> _dialog.value = PinDialog.NewHost(r.host, r.fingerprint, url)
                is GeminiResponse.CertMismatch -> _dialog.value = PinDialog.Mismatch(r.host, r.pinned, r.presented, url)
                is GeminiResponse.Success -> {
                    val mime = r.meta.substringBefore(';').trim().ifEmpty { "text/gemini" }
                    _state.value = if (mime.startsWith("text/") || mime == "text/gemini") {
                        BrowserState.Text(url, mime, GemtextParser.parse(r.body.toString(Charsets.UTF_8)))
                    } else {
                        BrowserState.Binary(url, mime, r.body)
                    }
                }
                is GeminiResponse.Redirect -> {
                    if (hops >= MAX_REDIRECTS) {
                        _state.value = BrowserState.Failed(url, r.status, "Too many redirects")
                    } else {
                        val next = LinkResolver.resolve(parsed, r.target)?.render()
                        if (next == null) _state.value = BrowserState.Failed(url, r.status, "Bad redirect to ${r.target}")
                        else {
                            if (record) { history.addLast(next); trimHistory() }
                            _address.value = next
                            open(next, record = false, hops = hops + 1)
                        }
                    }
                }
                is GeminiResponse.Input -> _input.value = InputPrompt(url, r.prompt, r.sensitive)
                is GeminiResponse.ClientCertRequired -> _state.value = BrowserState.Failed(url, 60, r.info)
                is GeminiResponse.Failure -> _state.value = BrowserState.Failed(url, r.status, r.message)
            }
        }
    }

    fun acceptPin() {
        val d = _dialog.value ?: return
        val (host, url) = when (d) {
            is PinDialog.NewHost -> d.host to d.url
            is PinDialog.Mismatch -> d.host to d.url
        }
        viewModelScope.launch {
            container.trust.clear(host)   // pin() overwrites; clear keeps intent explicit
            _dialog.value = null
            open(url, record = false, mode = PinMode.ACCEPT_MISMATCH)
        }
    }

    fun dismissPin() {
        _dialog.value = null
        _state.value = BrowserState.Idle
    }

    fun submitInput(value: String) {
        val p = _input.value ?: return
        _input.value = null
        val base = GeminiUrl.parse(p.url) ?: return
        val encoded = URLEncoder.encode(value, "UTF-8").replace("+", "%20")
        navigate(base.copy(path = base.path.substringBefore('?') + "?" + encoded).render())
    }

    fun dismissInput() { _input.value = null }

    private fun currentUrl(): String? = (state.value as? BrowserState.Text)?.url
        ?: (state.value as? BrowserState.Binary)?.url
        ?: (state.value as? BrowserState.Failed)?.url
        ?: (state.value as? BrowserState.Loading)?.url

    private fun trimHistory() {
        while (history.size > MAX_HISTORY) history.removeFirst()
        savedState[KEY_HISTORY] = ArrayList(history)
    }

    companion object {
        private const val KEY_HISTORY = "history"
        private const val MAX_HISTORY = 50
        private const val MAX_REDIRECTS = 5

        fun factory(container: AppContainer) = viewModelFactory {
            initializer { BrowserViewModel(container, createSavedStateHandle()) }
        }
    }
}