import type { Instrumentation } from "next";
// Route patterns only. Never include user inputs, request headers or cookies.
export const onRequestError: Instrumentation.onRequestError = (
  error,
  _request,
  context,
) => {
  console.error(
    JSON.stringify({
      event: "request_error",
      route: context.routePath,
      digest:
        error instanceof Error &&
        "digest" in error &&
        typeof error.digest === "string"
          ? error.digest
          : undefined,
      source: context.routeType,
    }),
  );
};
