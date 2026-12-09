import type { UserRole } from "@vet/shared";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        companyId: string;
        name: string;
        email: string;
        role: UserRole;
      };
    }
  }
}

export {};
