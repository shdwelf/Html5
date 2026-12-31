package town.capsule.app

import android.app.Application
import town.capsule.app.di.AppContainer

class CapsuleTownApp : Application() {

    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        container.scheduleMaintenance()
    }
}