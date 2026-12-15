// Runs before each e2e test file: use a separate test database and in-process jobs.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://edu:edu@localhost:5440/edu_test?schema=public';
process.env.QUEUE_MODE = 'inline';
process.env.RUN_WORKER = 'false';
process.env.SMS_ENABLED = 'true';
process.env.ACCESS_PASS_REQUIRED = 'true';
process.env.SMS_PROVIDER = 'console';
process.env.WHATSAPP_PROVIDER = 'console';
process.env.GOOGLE_CLIENT_ID = '';
process.env.GOOGLE_CLIENT_SECRET = '';
process.env.NEW_DEVICE_OTP = 'true';
process.env.PESAPAL_ENV = 'mock';
process.env.LOG_LEVEL = 'warn';
