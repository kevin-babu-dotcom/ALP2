import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signup } from "./actions";

export default function SignupPage() {
  return (
    <div className="card-paper mx-auto mt-8 flex max-w-sm flex-col gap-6 rounded-2xl p-6">
      <div>
        <p className="script-accent text-lg opacity-70">join the celebration</p>
        <h1 className="display-heading text-3xl">Sign up</h1>
      </div>
      <AuthForm action={signup} submitLabel="Sign up" />
      <p className="text-sm font-medium">
        Already have an account?{" "}
        <Link href="/login" className="font-extrabold underline decoration-2 underline-offset-2">
          Log in
        </Link>
      </p>
    </div>
  );
}
