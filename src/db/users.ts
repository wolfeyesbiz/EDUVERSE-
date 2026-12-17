import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { classEnrollments, users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, name?: string) {
  try {
    const fallbackName = name?.trim() || email.split('@')[0] || 'EDUVERSE Learner';
    const result = await db
      .insert(users)
      .values({
        uid,
        email: email.toLowerCase(),
        name: fallbackName,
        role: 'student',
        semester: 4,
        scheme: '2022',
        department: 'Computer Science & Engineering',
        onboarded: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email.toLowerCase(),
          updatedAt: new Date(),
        },
      })
      .returning();

    const user = result[0];

    // Auto-link any pending teacher class enrollments matching this email
    if (user) {
      await db
        .update(classEnrollments)
        .set({ studentId: user.id, status: 'enrolled' })
        .where(eq(classEnrollments.studentEmail, user.email.toLowerCase()));
    }

    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  payload: {
    name?: string;
    role?: 'student' | 'teacher';
    usn?: string | null;
    semester?: number;
    scheme?: string;
    department?: string;
    onboarded?: boolean;
  },
) {
  try {
    const updateSet: Record<string, unknown> = { updatedAt: new Date() };
    if (payload.name !== undefined) updateSet.name = payload.name.trim();
    if (payload.role !== undefined) updateSet.role = payload.role;
    if (payload.usn !== undefined) updateSet.usn = payload.usn ? payload.usn.trim().toUpperCase() : null;
    if (payload.semester !== undefined) updateSet.semester = payload.semester;
    if (payload.scheme !== undefined) updateSet.scheme = payload.scheme;
    if (payload.department !== undefined) updateSet.department = payload.department.trim();
    if (payload.onboarded !== undefined) updateSet.onboarded = payload.onboarded;

    const result = await db
      .update(users)
      .set(updateSet)
      .where(eq(users.uid, uid))
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user profile update failed:', error);
    throw new Error('Failed to update user profile.', { cause: error });
  }
}
