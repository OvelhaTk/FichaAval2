require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const { connectDatabase, prisma } = require("./config/database");
const logger = require("./utils/logger");

const app = express();
const PORT = process.env.PORT || 3001;

// 1. SEGURANCA
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" }, contentSecurityPolicy: false }));

// 2. CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",")
    : ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
}));

// 3. BODY PARSERS
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// 4. LOGGING HTTP
app.use(morgan("[:date[clf]] :method :url :status :res[content-length] - :response-time ms", {
  stream: { write: function(msg) { logger.http(msg.trim()); } },
}));

// 5. RATE LIMITING
var limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 200,
  message: { success: false, message: "Muitas requisicoes. Tente novamente em alguns minutos." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/", limiter);

// 6. LOG DE PERFORMANCE
app.use(function(req, res, next) {
  var start = Date.now();
  var originalEnd = res.end;
  res.end = function() {
    var duration = Date.now() - start;
    if (duration > 2000) {
      console.log("\x1b[31m[LENTO] " + req.method + " " + req.originalUrl + " -> " + res.statusCode + " (" + duration + "ms)\x1b[0m");
    } else if (duration > 500) {
      console.log("\x1b[33m[AVISO] " + req.method + " " + req.originalUrl + " -> " + res.statusCode + " (" + duration + "ms)\x1b[0m");
    }
    return originalEnd.apply(this, arguments);
  };
  next();
});

// 7. ROTA DE STATUS
app.get("/api/status", async function(req, res) {
  try {
    var start = Date.now();
    var dbStart = Date.now();
    await prisma.$queryRawUnsafe("SELECT 1");
    var dbTime = Date.now() - dbStart;
    var mem = process.memoryUsage();
    res.json({
      success: true,
      data: {
        status: "online",
        uptime: Math.floor(process.uptime()) + "s",
        memory: {
          rss: Math.round(mem.rss / 1024 / 1024) + "MB",
          heapUsed: Math.round(mem.heapUsed / 1024 / 1024) + "MB",
          heapTotal: Math.round(mem.heapTotal / 1024 / 1024) + "MB",
        },
        database: { connected: true, responseTime: dbTime + "ms" },
        totalResponseTime: (Date.now() - start) + "ms",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, data: { status: "error", database: { connected: false }, error: error.message } });
  }
});

// 8. HEALTH CHECK
app.get("/api/health", function(req, res) {
  res.json({
    success: true,
    message: "Sistema de Avaliacao de Fornecedores - Online",
    timestamp: new Date().toISOString(),
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
  });
});

// 9. ROTAS DA API
app.use("/api/auth", require("./modules/auth/auth.routes"));
app.use("/api/users", require("./modules/users/user.routes"));
app.use("/api/suppliers", require("./modules/suppliers/supplier.routes"));
app.use("/api/evaluations", require("./modules/evaluations/evaluation.routes"));
app.use("/api/forms", require("./modules/forms/form.routes"));
app.use("/api/dashboard", require("./modules/dashboard/dashboard.routes"));
app.use("/api/reports", require("./modules/reports/report.routes"));
app.use("/api/admin", require("./modules/admin/admin.routes"));

// 10. ROTA 404
app.use(function(req, res) {
  res.status(404).json({ success: false, message: "Rota nao encontrada: " + req.method + " " + req.originalUrl });
});

// 11. TRATAMENTO DE ERROS GLOBAL
app.use(function(err, req, res, next) {
  logger.error("Erro nao tratado:", { message: err.message, stack: err.stack, url: req.originalUrl, method: req.method });
  if (err.status) {
    return res.status(err.status).json({ success: false, message: err.message });
  }
  res.status(500).json({ success: false, message: "Erro interno do servidor." });
});

// 12. INICIAR SERVIDOR
async function startServer() {
  try {
    var dbConnected = await connectDatabase();
    if (!dbConnected) {
      console.error("FALHA AO CONECTAR NO BANCO. Verifique o .env");
      process.exit(1);
    }
    app.listen(PORT, "0.0.0.0", function() {
      console.log("");
      console.log("==========================================");
      console.log("  SERVIDOR INICIADO COM SUCESSO!");
      console.log("  URL Local: http://localhost:" + PORT);
      console.log("  Ambiente: " + (process.env.NODE_ENV || "development"));
      console.log("  Status: http://localhost:" + PORT + "/api/status");
      console.log("==========================================");
      console.log("");
    });
  } catch (error) {
    console.error("ERRO FATAL ao iniciar servidor:", error.message);
    process.exit(1);
  }
}

startServer();
module.exports = app;