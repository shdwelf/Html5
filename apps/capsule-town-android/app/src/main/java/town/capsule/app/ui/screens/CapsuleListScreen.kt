package town.capsule.app.ui.screens

@Composable
fun CapsuleListScreen(container: AppContainer, onCreate: () -> Unit, onOpen: (String) -> Unit) {
    // TODO: collect names() into state, LazyColumn of capsule rows, FAB -> onCreate
}

@Composable
fun CapsuleDetailScreen(container: AppContainer, name: String, onDeploy: () -> Unit, onLogs: () -> Unit) {
    // TODO: whoami() status card, action list, destructive delete with confirm dialog
}