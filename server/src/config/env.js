import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || '',
  nodeEnv: process.env.NODE_ENV || 'development',
  watsonxApiKey: process.env.WATSONX_API_KEY || '',
  watsonxUrl: process.env.WATSONX_URL || 'https://us-south.ml.cloud.ibm.com',
  watsonxProjectId: process.env.WATSONX_PROJECT_ID || '',
};

export default env;
