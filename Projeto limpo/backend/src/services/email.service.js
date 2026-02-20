const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

const EmailService = {
  async getTransporter() {
    // Se estivermos em desenvolvimento e não tivermos chaves no .env
    if (!process.env.EMAIL_USER) {
      // Cria uma conta de teste gratuita no Ethereal.email automaticamente
      const testAccount = await nodemailer.createTestAccount();
      return nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }

    // Se você já tiver as chaves no .env futuramente
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  },

  async sendStepNotification(to, userName, recordId, stepName) {
    try {
      const transporter = await this.getTransporter();
      const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/evaluations/${recordId}`;
      
      const info = await transporter.sendMail({
        from: '"SaaS BPM Teste" <no-reply@saasbpm.com>',
        to,
        subject: `🔔 Pendência: ${stepName}`,
        html: `<h2>Olá, ${userName}</h2><p>Novo processo pendente: <strong>${recordId}</strong></p><a href="${loginUrl}">Ver detalhes</a>`
      });

      // Se for conta de teste, ele imprime a URL para você ver o e-mail no console
      if (!process.env.EMAIL_USER) {
        console.log("-----------------------------------------");
        console.log("📧 E-MAIL DE TESTE ENVIADO!");
        console.log(`🔗 Visualize aqui: ${nodemailer.getTestMessageUrl(info)}`);
        console.log("-----------------------------------------");
      }
      
      logger.info(`Notificação processada para ${to}`);
    } catch (error) {
      logger.error(`Erro ao processar e-mail: ${error.message}`);
    }
  }
};

module.exports = EmailService;