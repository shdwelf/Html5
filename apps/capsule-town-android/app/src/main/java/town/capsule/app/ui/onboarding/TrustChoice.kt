package town.capsule.app.ui.onboarding

import androidx.lifecycle.ViewModel
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import town.capsule.app.data.prefs.SettingsStore

enum class TrustChoice { ASK, SILENT }

class TrustExplainerViewModel(
    private val settings: SettingsStore,
    private val firstRun: Boolean,
) : ViewModel() {

    private val _choice = MutableStateFlow(TrustChoice.ASK)
    val choice: StateFlow<TrustChoice> = _choice.asStateFlow()

    private val _saving = MutableStateFlow(false)
    val saving: StateFlow<Boolean> = _saving.asStateFlow()

    val isFirstRun: Boolean get() = firstRun

    fun choose(choice: TrustChoice) { _choice.value = choice }

    fun complete(onDone: () -> Unit) {
        if (_saving.value) return
        _saving.value = true
        viewModelScope.launch {
            settings.setTofu(_choice.value == TrustChoice.ASK)
            settings.setTrustIntroSeen()
            _saving.value = false
            onDone()
        }
    }

    companion object {
        fun factory(settings: SettingsStore, firstRun: Boolean) = viewModelFactory {
            initializer { TrustExplainerViewModel(settings, firstRun) }
        }
    }
}