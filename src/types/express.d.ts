declare global {
  namespace Express {
    interface Request {
      authentication?: {
        readonly userId: string;
        readonly sessionId: string;
      };
    }
  }
}

export {};
