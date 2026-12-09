declare const Deno: {
  serve(handler: (request: Request) => Response): void;
};

Deno.serve((request: Request) => {
  if (request.method !== "GET") {
    return Response.json({ status: "method_not_allowed" }, { status: 405 });
  }

  return Response.json(
    { status: "ok" },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
});
