import { DocPage } from "../DocPage";

export const metadata = { title: "Mejores prácticas — Asistentes LyP" };

export default function MejoresPracticas() {
  return (
    <DocPage crumb="Mejores prácticas" title="Mejores prácticas con asistentes" filename="LyP-asistentes-mejores-practicas">
      <p className="kicker">Para todo el equipo</p>
      <h1>Mejores prácticas para trabajar con asistentes</h1>
      <p className="subtitle">
        Reglas simples para que el asistente devuelva lo que necesitás. Aplican a los seis
        asistentes de la Fundación y a cualquier herramienta similar.
      </p>

      <h2>1. Darle contexto desde el primer mensaje</h2>
      <p>
        Un asistente no sabe nada que no le digas. No supone, no recuerda conversaciones
        anteriores, no busca en archivos privados de la Fundación. Cuanto más contexto le des al
        principio, mejor sale el resultado.
      </p>
      <div className="callout warn">
        <strong>Mal:</strong> "Hacé un resumen sobre subsidios al transporte."<br />
        <strong>Bien:</strong> "Resumen de 1 página sobre subsidios al transporte en AMBA, periodo
        2020–2025, dirigido a un público no especialista, con tono editorial sobrio. Citá fuentes."
      </div>

      <h2>2. Pegarle los documentos de referencia</h2>
      <p>
        Si tu trabajo se basa en un informe, un PDF, una resolución: pegalo en el mismo mensaje, no
        lo describas. Subir el documento adjunto siempre da mejor resultado que pedirle al
        asistente que lo busque.
      </p>

      <h2>3. Pedirle un formato exacto</h2>
      <p>
        Si vas a usar la respuesta para algo concreto —cargarla a un sistema, mandarla por mail,
        comparar con otra cosa— pedile el formato textual que necesitás.
      </p>
      <div className="callout">
        <strong>Ejemplo:</strong> "Devolveme: Proveedor — Total — Fecha — Categoría. Sin texto adicional."
      </div>

      <h2>4. Iterar en la misma conversación</h2>
      <p>
        Si la primera respuesta no está bien, no abras una conversación nueva. Corregí en la
        misma: "Acortalo a la mitad", "Sacá el último párrafo", "El dato del IPC está mal, es 4.2%".
        El asistente recuerda todo lo que ya hablaron.
      </p>
      <p>
        Cuando cambiás de tarea, sí: empezá de cero. Mezclar contextos distintos empeora las
        respuestas.
      </p>

      <h2>5. Verificar siempre</h2>
      <p>
        Los asistentes son productivos pero <em>se equivocan</em>. Pueden inventar una cita, atribuir
        un dato a una fuente que no lo dice, o confundir nombres. Antes de publicar o asentar
        cualquier cosa: revisá los números clave, abrí los links citados, verificá los nombres
        propios.
      </p>
      <p>
        El asistente hace el primer 80%. El último 20% —el que requiere criterio y verificación—
        es humano y no se delega.
      </p>

      <h2>6. No pegar información sensible</h2>
      <p>
        No le pegues a un asistente: datos personales de donantes, contraseñas, información
        financiera no pública, borradores confidenciales antes de publicarse. Regla simple:{" "}
        <strong>si no se lo dirías a un consultor externo de paso, no se lo digas al asistente.</strong>
      </p>

      <h2>7. Guardar lo que funciona</h2>
      <p>
        Cuando encuentres una manera de pedir algo que da buen resultado, guardala en un doc
        compartido del equipo. La próxima vez que alguien tenga que hacer lo mismo, arranca con
        algo probado en vez de empezar de cero. Esto solo multiplica la productividad del sistema.
      </p>
    </DocPage>
  );
}
