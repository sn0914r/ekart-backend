import { type Request } from "express";

export function getRouteParam(
  param: string | string[] | undefined,
  fallback = "",
): string {
  if (Array.isArray(param)) {
    return param[0] || fallback;
  }
  return param || fallback;
}

export function getIdParam(req: Request, paramName = "id"): string {
  return getRouteParam(req.params[paramName]);
}
