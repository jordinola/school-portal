import { httpServer } from './app';
import { config } from './config/env';

const PORT = config.port;

httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT} in ${config.nodeEnv} mode`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
