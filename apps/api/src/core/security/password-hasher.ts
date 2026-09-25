import bcrypt from 'bcrypt';

/** bcrypt password hashing (Section 8, NFR06). */
export class PasswordHasher {
  private dummyHash: Promise<string> | undefined;

  constructor(private readonly cost: number) {}

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.cost);
  }

  /**
   * Compares a password with a stored hash. When there is no hash (unknown email, or an invited
   * employee without a password) it still runs a comparison, so response time does not reveal
   * whether an account exists (D08).
   */
  async verify(password: string, hash: string | null | undefined): Promise<boolean> {
    if (!hash) {
      await bcrypt.compare(password, await this.getDummyHash());
      return false;
    }
    return bcrypt.compare(password, hash);
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= bcrypt.hash('timing-equaliser', this.cost);
    return this.dummyHash;
  }
}
