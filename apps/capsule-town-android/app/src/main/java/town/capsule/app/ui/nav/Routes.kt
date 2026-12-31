package town.capsule.app.ui.nav

object Routes {
    const val LIST = "capsules"
    const val BROWSE = "browse?url={url}"
    const val SETTINGS = "settings"
    const val DETAIL = "capsule/{name}"
    const val DEPLOY = "capsule/{name}/deploy"
    const val EDITOR = "capsule/{name}/edit"
    const val LOGS = "capsule/{name}/logs"
    const val STATS = "capsule/{name}/stats"
    const val DOMAINS = "capsule/{name}/domains"

    fun detail(name: String) = "capsule/$name"
    fun deploy(name: String) = "capsule/$name/deploy"
    fun editor(name: String) = "capsule/$name/edit"
    fun logs(name: String) = "capsule/$name/logs"
    fun stats(name: String) = "capsule/$name/stats"
    fun domains(name: String) = "capsule/$name/domains"
    fun browse(url: String) = "browse?url=$url"
}