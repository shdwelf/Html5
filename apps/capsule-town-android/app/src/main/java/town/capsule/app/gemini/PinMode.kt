package town.capsule.app.gemini

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.net.InetSocketAddress
import java.security.cert.X509Certificate
import javax.net.ssl.SNIHostName
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocket
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

enum class PinMode { ASK, ACCEPT_NEW, ACCEPT_MISMATCH }

/**
 * Minimal Gemini client. Send "<url>\r\n" over TLS, read "<STATUS><SP>  <META>\r\n"
 * (max 1024 bytes), then the body. Certificates on Geminispace are self-signed,
 * so trust is TOFU: the caller decides, then retries with an accepting mode.
 */
class GeminiClient(private val trust: TrustOnFirstUse) {

    suspend fun fetch(url: GeminiUrl, mode: PinMode = PinMode.ASK): GeminiResponse =
        withContext(Dispatchers.IO) {
            val ctx = SSLContext.getInstance("TLS").apply { init(null, arrayOf<TrustManager>(AlwaysTrust), null) }
            (ctx.socketFactory.createSocket() as SSLSocket).use { socket ->
                socket.connect(InetSocketAddress(url.host, url.port), CONNECT_TIMEOUT)
                socket.sslParameters = socket.sslParameters.apply {
                    serverNames = listOf(SNIHostName(url.host))
                    endpointIdentificationAlgorithm = null   // TOFU, not PKI
                }
                socket.startHandshake()

                val presented = trust.fingerprint(socket.session.peerCertificates.first() as X509Certificate)
                when (val pinned = trust.pinned(url.host)) {
                    null -> if (mode == PinMode.ASK) {
                        return@withContext GeminiResponse.CertPrompt(url.host, presented)
                    } else {
                        trust.pin(url.host, presented)
                    }
                    presented -> Unit
                    else -> if (mode == PinMode.ASK) {
                        return@withContext GeminiResponse.CertMismatch(url.host, pinned, presented)
                    } else {
                        trust.pin(url.host, presented)   // explicit overwrite
                    }
                }

                socket.soTimeout = READ_TIMEOUT
                socket.outputStream.apply {
                    write((url.render() + "\r\n").toByteArray(Charsets.UTF_8))
                    flush()
                }
                GeminiResponse.parse(socket.inputStream)
            }
        }

    private object AlwaysTrust : X509TrustManager {
        override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
        override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
    }

    private companion object {
        const val CONNECT_TIMEOUT = 15_000
        const val READ_TIMEOUT = 30_000
    }
}