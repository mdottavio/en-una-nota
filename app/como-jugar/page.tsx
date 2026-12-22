import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Cómo jugar · En una nota",
  description: "Cómo conectar la tele, qué hace quien crea la partida y qué hacen los jugadores.",
};

export default function HowTo() {
  return (
    <main className="page doc">
      <Link className="back" href="/">← En una nota</Link>
      <h1>Cómo jugar</h1>
      <p className="lead">Suena un pedacito de una canción y el primero que pulsa en su celular tiene 5 segundos para adivinarla.</p>

      <nav className="card toc" aria-label="En esta página">
        <a href="#necesitan">Qué necesitan</a>
        <a href="#tele">Conectar la tele o una compu</a>
        <a href="#creador">Quien crea la partida</a>
        <a href="#jugadores">Los jugadores</a>
        <a href="#reglas">Reglas y puntos</a>
        <a href="#problemas">Si algo falla</a>
      </nav>

      <section id="necesitan">
        <h2>Qué necesitan</h2>
        <ul>
          <li><b>Un celular para quien crea la partida.</b> Desde ahí se maneja todo.</li>
          <li><b>Un celular por jugador.</b> No hay que instalar nada ni crear cuenta.</li>
          <li><b>Una pantalla con parlante</b>: tele, compu o notebook. Es opcional, pero mucho más divertido.</li>
          <li>Internet en todos los dispositivos.</li>
        </ul>
      </section>

      <section id="tele">
        <h2>Conectar la tele o una compu</h2>
        <p>La tele muestra el código para entrar, los puntos y quién pulsó, y la música sale por ahí. Elegí la opción que tengas a mano:</p>

        <div className="card option">
          <h3>Smart TV con navegador</h3>
          <ol>
            <li>Abrí el navegador de la tele y entrá a <b>en-una-nota-six.vercel.app/tv</b>.</li>
            <li>Poné el código de 4 letras que ve quien creó la partida y tocá <b>Conectar tele</b>.</li>
          </ol>
          <p className="note">Si el navegador de la tele es viejo y la página no carga bien, usá una compu.</p>
        </div>

        <div className="card option">
          <h3>Compu o notebook</h3>
          <ol>
            <li>Si querés verla en la tele, conectala por HDMI. Si no, alcanza con la pantalla y el parlante de la compu.</li>
            <li>En Chrome, entrá a <b>en-una-nota-six.vercel.app/tv</b>, poné el código y tocá <b>Conectar tele</b>.</li>
            <li>Poné el navegador en pantalla completa (F11, o Ctrl+Cmd+F en Mac).</li>
          </ol>
        </div>

        <div className="card option">
          <h3>Chromecast o Google TV</h3>
          <ol>
            <li>En una compu, abrí <b>/tv</b> en Chrome y conectala con el código.</li>
            <li>En el menú de Chrome (⋮), elegí <b>Transmitir…</b> y después tu tele.</li>
          </ol>
        </div>

        <div className="card option">
          <h3>Sin tele</h3>
          <p>La música sale por el celular de quien creó la partida. Si querés más volumen, conectale un parlante Bluetooth.</p>
        </div>

        <p className="warn">No dupliques en la tele la pantalla del celular de quien creó la partida, con AirPlay o duplicar pantalla: ahí aparecen las respuestas. Usá siempre la página <b>/tv</b>.</p>
        <p>Cuando se conecta una tele, la música pasa sola a la tele. Quien creó la partida puede devolverla a su celular desde <b>Sonido</b>.</p>
      </section>

      <section id="creador">
        <h2>Quien crea la partida</h2>
        <p>Hace de conductor del programa: maneja la música, ve las respuestas y decide si están bien. No juega.</p>
        <ol>
          <li>Entra a <b>en-una-nota-six.vercel.app</b> y toca <b>Crear partida</b>.</li>
          <li>La app sortea una lista de temas. Se puede sortear otra o elegirla.</li>
          <li>Pasa el código o el QR a los demás y ve quién se va conectando.</li>
          <li>Toca <b>Probar sonido</b>: suena un tema entero en la tele, para ajustar el volumen. Ese tema queda afuera de la partida.</li>
          <li>Toca <b>Comenzar partida</b>.</li>
          <li>En cada canción, toca <b>▶ 1 seg</b>, <b>▶ 2 seg</b> o <b>▶ 4 seg</b>.</li>
          <li>Cuando alguien pulsa, ve el título y el artista con 5 segundos de cuenta regresiva, y toca <b>Acertó</b> o <b>Erró</b>.</li>
          <li>Si erró, la vuelve a pasar. Si nadie la saca, toca <b>Saltear y mostrar el tema</b> y en la tele suena el video.</li>
          <li>Toca <b>Próximo tema</b> para seguir. Con <b>Terminar partida</b> se ven los puntos, y de ahí se puede jugar otra lista o volver al menú.</li>
        </ol>
        <p className="note">Si un tema empieza en silencio, toca <b>Empieza en silencio: adelantar 2 seg</b>. Los resultados de las partidas quedan guardados sólo en su celular.</p>
      </section>

      <section id="jugadores">
        <h2>Los jugadores</h2>
        <ol>
          <li>Escanean el QR de la tele o entran a <b>en-una-nota-six.vercel.app</b> y ponen el código.</li>
          <li>Escriben su nombre y esperan a que empiece.</li>
          <li>Cuando suena la música, el <b>botón rojo</b> se enciende. Si la saben, lo aprietan.</li>
          <li>Si fueron los primeros, la pantalla se pone roja: tienen 5 segundos para decir la respuesta en voz alta.</li>
        </ol>
        <p className="note">Dejen el celular desbloqueado y con la página abierta. Si se corta, vuelvan a abrir el link: siguen en la partida con sus puntos.</p>
      </section>

      <section id="reglas">
        <h2>Reglas y puntos</h2>
        <ul>
          <li>Responde sólo el primero que pulsa.</li>
          <li>Si acierta, suma <b>1 punto</b>. Si erra, <b>pierde 1 punto</b>, así que no conviene pulsar de ansioso.</li>
          <li>Si erra, la canción se vuelve a pasar y pueden pulsar todos de nuevo.</li>
          <li>Gana quien tenga más puntos al final de la lista.</li>
        </ul>
      </section>

      <section id="problemas">
        <h2>Si algo falla</h2>
        <dl>
          <dt>No se escucha nada</dt>
          <dd>Subí el volumen y tocá <b>Probar sonido</b>. Si no arranca, tocá <b>Destapar video</b> y tocá el video directamente: algunos celulares y teles piden un toque para habilitar el sonido.</dd>
          <dt>Un tema no se puede reproducir</dt>
          <dd>La app prueba otra versión sola. Si tampoco anda, avisa y se puede saltear.</dd>
          <dt>Aparece una publicidad</dt>
          <dd>Viene de YouTube. Esperá a que termine y volvé a tocar play.</dd>
          <dt>A alguien no se le activa el botón</dt>
          <dd>Que recargue la página. Sigue en la partida con sus puntos.</dd>
        </dl>
      </section>

      <Link className="btn" href="/">Ir a jugar</Link>
    </main>
  );
}
