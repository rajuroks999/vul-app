const { createClient } = require('redis');

const redisClient = createClient({
  url: `redis://${process.env.REDIS_HOST || 'redis'}:${process.env.REDIS_PORT || 6379}`,
});

redisClient.on('error', (err) => {
  console.error('Redis error:', err.message);
});

async function connectRedis() {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    await redisClient.set('apextrust:boot', new Date().toISOString());
    console.log('Redis connection established');
  } catch (err) {
    console.error('Redis connection failed (continuing without cache):', err.message);
  }
}

module.exports = { redisClient, connectRedis };
