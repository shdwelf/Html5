package town.capsule.app.gemini

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.net.InetSocketAddress
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocket
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

/**
 * Minimal Gemini client. Protocol: send "<url>\r\n" over TLS, read
 * "<STATUS><SPACE><META>\r\n" (max 1024 bytes), then META-sized body by status class.
 * Certificates are always self-signed here, so verification is TOFU, not PKI.
 */
class GeminiClient(private val trust: TrustOnFirstUse) {

    suspend fun fetch(url: GeminiUrl, pinResolver: (host: String, fingerprint: String) -> Boolean): GeminiResponse =
        withContext(Dispatchers.IO) {
            val ctx = SSLContext.getInstance("TLS").apply {
                init(null, arrayOf<TrustManager>(AlwaysTrust), null)
            }
            val host = url.host
            val socket = ctx.socketFactory.createSocket() as SSLSocket
            socket.connect(InetSocketAddress(host, url.port), 15_000)
            // SNI only for custom domains; native hosts are matched by the server anyway.
            socket.sslParameters = socket.sslParameters.apply { serverNames = listOf(javax.net.ssl.SNIHostName(host)) }
            socket.startHandshake()

            val cert = socket.session.peerCertificates.first() as X509Certificate
            val fingerprint = trust.fingerprint(cert)
            val known = trust.pinned(host)
            if (known == null) {
                if (!pinResolver(host, fingerprint)) return@withContext GeminiResponse.CertPrompt(host, fingerprint)
                trust.pin(host, fingerprint)
            } else if (known != fingerprint) {
                return@withContext GeminiResponse.CertMismatch(host, known, fingerprint)
            }

            socket.soTimeout = 30_000
            socket.outputStream.apply {
                write((url.render() + "\r\n").toByteArray(Charsets.UTF_8))
                flush()
            }
            GeminiResponse.parse(socket.inputStream)
        }

    private object AlwaysTrust : X509TrustManager {
        override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
        override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
    }
}