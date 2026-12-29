import http from "node:http";

const ORIGIN = new URL(
  "https://wispy-snowflake-0149.joan-rivera2.workers.dev"
);

const PORT = Number(process.env.PORT || 10000);

const server = http.createServer(async (req, res) => {
  try {
    const target = new URL(req.url || "/", ORIGIN);

    const headers = new Headers();

    for (const [name, value] of Object.entries(req.headers)) {
      if (
        value !== undefined &&
        ![
          "host",
          "connection",
          "content-length",
          "transfer-encoding",
          "upgrade",
          "keep-alive",
          "proxy-connection",
          "te",
          "trailer"
        ].includes(name.toLowerCase())
      ) {
        headers.set(
          name,
          Array.isArray(value) ? value.join(", ") : value
        );
      }
    }

    headers.set("host", ORIGIN.host);

    const method = req.method || "GET";

    const body =
      method === "GET" || method === "HEAD"
        ? undefined
        : req;

    const response = await fetch(target, {
      method,
      headers,
      body,
      duplex: body ? "half" : undefined,
      redirect: "manual"
    });

    const responseHeaders = {};

    response.headers.forEach((value, name) => {
      if (
        ![
          "connection",
          "transfer-encoding",
          "content-length",
          "content-encoding"
        ].includes(name.toLowerCase())
      ) {
        responseHeaders[name] = value;
      }
    });

    // Mantener el dominio público en redirecciones del Worker.
    if (responseHeaders.location) {
      const location = new URL(
        responseHeaders.location,
        ORIGIN
      );

      if (location.origin === ORIGIN.origin) {
        const publicHost =
          process.env.PUBLIC_HOST || req.headers.host;

        location.protocol = "https:";
        location.host = publicHost;

        responseHeaders.location = location.toString();
      }
    }

    res.writeHead(response.status, responseHeaders);

    if (response.body) {
      for await (const chunk of response.body) {
        res.write(chunk);
      }
    }

    res.end();
  } catch (error) {
    console.error("Proxy error:", error);
    if (!res.headersSent) {
      res.writeHead(502, {
        "Content-Type": "text/plain; charset=utf-8"
      });
    }
    res.end("Error al consultar la aplicación");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Proxy iniciado en puerto ${PORT}`);
});
