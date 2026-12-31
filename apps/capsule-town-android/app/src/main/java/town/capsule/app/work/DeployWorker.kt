package town.capsule.app.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters

class DeployWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val capsule = inputData.getString(KEY_CAPSULE) ?: return Result.failure()
        val treeUri = inputData.getString(KEY_TREE) ?: return Result.failure()
        // TODO: archiver.archive() -> api.deploy() with the stored token, retry on 5xx/IO
        return Result.success()
    }

    companion object {
        const val KEY_CAPSULE = "capsule"
        const val KEY_TREE = "tree"
    }
}