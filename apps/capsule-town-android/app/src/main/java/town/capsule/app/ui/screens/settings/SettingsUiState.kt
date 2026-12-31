package town.capsule.app.ui.screens.settings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import town.capsule.app.BuildConfig
import town.capsule.app.di.AppContainer
import town.capsule.app.gemini.PinRecord

data class SettingsUiState(
    val pins: List<PinRecord> = emptyList(),
    val tofu: Boolean = true,
    val apiUrl: String = "",
    val capsuleNames: List<String> = emptyList(),
    val busy: Boolean = false,
)

sealed interface SettingsDialog {
    data class Detail(val record: PinRecord) : SettingsDialog
    data class ConfirmRemove(val host: String) : SettingsDialog
    data class RePin(val host: String, val previous: String, val presented: String) : SettingsDialog
    data object Import : SettingsDialog
    data class Export(val payload: String) : SettingsDialog
    data object ClearAll : SettingsDialog
}

class SettingsViewModel(private val container: AppContainer) : ViewModel() {

    private val _state = MutableStateFlow(SettingsUiState())
    val state: StateFlow<SettingsUiState> = _state.asStateFlow()

    private val _dialog = MutableStateFlow<SettingsDialog?>(null)
    val dialog: StateFlow<SettingsDialog?> = _dialog.asStateFlow()

    private val _message = MutableStateFlow<String?>(null)
    val message: StateFlow<String?> = _message.asStateFlow()

    init {
        viewModelScope.launch {
            combine(container.trust.pins, container.settings.tofuMode, container.settings.apiUrl) { pins, tofu, url ->
                Triple(pins, tofu, url)
            }.collect { (pins, tofu, url) ->
                _state.value = _state.value.copy(pins = pins, tofu = tofu, apiUrl = url)
            }
        }
        viewModelScope.launch {
            _state.value = _state.value.copy(capsuleNames = container.tokens.names())
        }
    }

    fun openDetail(record: PinRecord) { _dialog.value = SettingsDialog.Detail(record) }
    fun openRemove(host: String) { _dialog.value = SettingsDialog.ConfirmRemove(host) }
    fun openImport() { _dialog.value = SettingsDialog.Import }
    fun openClearAll() { _dialog.value = SettingsDialog.ClearAll }
    fun openExport() { _dialog.value = SettingsDialog.Export(container.trust.exportJson()) }
    fun dismissDialog() { _dialog.value = null }
    fun consumeMessage() { _message.value = null }

    fun removePin(host: String) {
        container.trust.clear(host)
        _dialog.value = null
        _message.value = "Pin removed for $host"
    }

    fun clearAllPins() {
        container.trust.clearAll()
        _dialog.value = null
        _message.value = "All pins cleared"
    }

    fun rePin(host: String) {
        val previous = container.trust.pinned(host) ?: return
        _state.value = _state.value.copy(busy = true)
        viewModelScope.launch {
            container.gemini.probeCertificate(host)
                .onSuccess { presented ->
                    _state.value = _state.value.copy(busy = false)
                    if (presented == previous) _message.value = "$host still presents the pinned certificate"
                    else _dialog.value = SettingsDialog.RePin(host, previous, presented)
                }
                .onFailure {
                    _state.value = _state.value.copy(busy = false)
                    _message.value = "Could not reach $host: ${it.message ?: "handshake failed"}"
                }
        }
    }

    fun confirmRePin(host: String, presented: String) {
        container.trust.pin(host, presented)
        _dialog.value = null
        _message.value = "Pin updated for $host"
    }

    fun importPins(raw: String, replaceConflicts: Boolean) {
        val report = container.trust.importJson(raw, replaceConflicts)
        _dialog.value = null
        _message.value = buildString {
            append("Imported ${report.added} pin(s)")
            if (report.unchanged > 0) append(", ${report.unchanged} already present")
            if (report.conflicts > 0) append(", ${report.conflicts} conflict(s)")
            if (report.invalid > 0) append(", ${report.invalid} invalid")
        }
    }

    fun setTofu(enabled: Boolean) {
        viewModelScope.launch { container.settings.setTofu(enabled) }
    }

    fun saveApiUrl(url: String) {
        val trimmed = url.trim()
        if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
            _message.value = "Base URL must start with http:// or https://"
            return
        }
        viewModelScope.launch {
            container.settings.setApiUrl(trimmed)
            _message.value = "API base set to $trimmed"
        }
    }

    fun resetApiUrl() {
        viewModelScope.launch {
            container.settings.setApiUrl(BuildConfig.API_URL)
            _message.value = "API base reset to ${BuildConfig.API_URL}"
        }
    }

    fun revealToken(name: String) {
        viewModelScope.launch {
            val token = container.tokens.get(name)
            if (token != null) _message.value = token
        }
    }

    fun exportTokens(): String = buildString {
        appendLine("capsules:")
        _state.value.capsuleNames.forEach { name ->
            appendLine("  - name: $name")
            appendLine("    access_token: ${container.tokens.get(name).orEmpty()}")
        }
    }

    companion object {
        fun factory(container: AppContainer) = viewModelFactory {
            initializer { SettingsViewModel(container) }
        }
    }
}