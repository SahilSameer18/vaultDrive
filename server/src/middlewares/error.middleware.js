import ApiError from "../utils/ApiError.js";

const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  let error = err;

  if (!(error instanceof ApiError)) {
    const statusCode = err.code === "P2002" ? 409 : err.code === "P2025" ? 404 :
      (Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500);
    const message = statusCode === 409 ? "A record with these details already exists" :
      statusCode === 404 ? "Record not found" : statusCode < 500 ? "Invalid request" : "Internal Server Error";
    error = new ApiError(statusCode, message);
    if (statusCode >= 500) console.error("Unhandled API error", { method: req.method, code: err.code || err.name });
  }

  const response = {
    success: false,
    message: error.message,
    errors: error.errors || [],
    ...(process.env.NODE_ENV === "development" && { stack: error.stack }),
  };

  return res.status(error.statusCode).json(response);
};

export default errorMiddleware;
