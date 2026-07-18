declare global {
  namespace Express {
    interface Request {
      authentication?: {
        readonly userId: string;
      };
    }
  }
}

export {};
