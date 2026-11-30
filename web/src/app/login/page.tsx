import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { login } from "./actions";

export default function LoginPage() {
  return (
    <div className="card-paper mx-auto mt-8 flex max-w-sm flex-col gap-6 rounded-2xl p-6">
      <div>
        <p className="script-accent text-lg opacity-70">welcome back</p>
        <h1 className="display-heading text-3xl">Log in</h1>
      </div>
      <AuthForm action={login} submitLabel="Log in" />
      <p className="text-sm font-medium">
        No account?{" "}
        <Link href="/signup" className="font-extrabold underline decoration-2 underline-offset-2">
          Sign up
        </Link>
      </p>
    </div>
  );
}
