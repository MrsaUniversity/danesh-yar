"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Eye, EyeOff, GraduationCap, Loader2, Lock, User } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const loginFormSchema = z.object({
  username: z.string().trim().min(1, "نام کاربری را وارد کن"),
  password: z.string().min(1, "رمز عبور را وارد کن"),
  remember: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginView() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      username: "",
      password: "",
      remember: false,
    },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        redirectTo?: string;
        panel?: "girl" | "boy";
        passwordIsDefault?: boolean;
      };

      if (!res.ok || !data.ok) {
        setServerError(data.error || "نام کاربری یا رمز عبور اشتباه است");
        return;
      }

      if (typeof window !== "undefined") {
        sessionStorage.setItem("dy_just_logged_in", "1");
        sessionStorage.setItem("dy_welcome_pending", "1");
        if (data.passwordIsDefault) {
          sessionStorage.setItem("dy_password_is_default", "1");
        } else {
          sessionStorage.removeItem("dy_password_is_default");
        }
      }

      router.replace(data.redirectTo || (data.panel === "girl" ? "/girl" : "/boy"));
      router.refresh();
    } catch {
      setServerError("خطا در ارتباط با سرور؛ لطفاً دوباره امتحان کن");
    }
  }

  return (
    <div className="dy-login-bg relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-8 text-slate-50">
      {/* Ambient Glow Orbs */}
      <div
        aria-hidden="true"
        className="dy-login-orb-blush pointer-events-none absolute -top-20 right-16 h-[520px] w-[520px] rounded-full blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="dy-login-orb-pink pointer-events-none absolute bottom-0 right-1/4 h-[420px] w-[420px] rounded-full blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="dy-login-orb-violet pointer-events-none absolute top-1/3 left-1/2 h-[460px] w-[460px] -translate-x-1/2 rounded-full blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="dy-login-orb-cyan pointer-events-none absolute -bottom-24 left-10 h-[540px] w-[540px] rounded-full blur-[130px]"
      />

      {/* Right Side Decorations (Pink books, satin bow, blossoms, law scales) */}
      <div
        aria-hidden="true"
        className="dy-decor-right-mask pointer-events-none absolute top-1/2 right-4 hidden h-[640px] w-[440px] -translate-y-1/2 select-none lg:block"
      >
        <Image
          src="/art/login-right-decor.jpg"
          alt="کتاب‌های صورتی، روبان، شکوفه و ترازوی عدالت"
          fill
          sizes="440px"
          className="object-cover"
          priority
        />
      </div>

      {/* Left Side Decorations (Laptop with code, keyboard, CPU) */}
      <div
        aria-hidden="true"
        className="dy-decor-left-mask pointer-events-none absolute top-1/2 left-4 hidden h-[640px] w-[440px] -translate-y-1/2 select-none lg:block"
      >
        <Image
          src="/art/login-left-decor.jpg"
          alt="لپ‌تاپ کدنویسی، کیبورد مکانیکی و تراشه پردازنده"
          fill
          sizes="440px"
          className="object-cover"
          priority
        />
      </div>

      {/* Center Frosted Glass Card */}
      <main className="relative z-10 w-full max-w-[440px]">
        <Card variant="glass" className="dy-login-card p-8 text-center">
          <CardContent className="flex flex-col items-center p-0">
            {/* Logo & Title */}
            <div className="mb-3 flex h-[74px] w-[74px] items-center justify-center rounded-full border border-white/60 bg-white/15 shadow-[0_0_28px_rgba(255,255,255,0.28)]">
              <GraduationCap className="size-11 text-white" aria-hidden="true" />
            </div>
            <h1 className="text-[32px] leading-tight font-extrabold text-white">دانش‌یار</h1>
            <p className="mt-1 mb-6 text-[15px] font-medium text-slate-100/90">
              خوش اومدی! وارد پنل خودت شو
            </p>

            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex w-full flex-col gap-4 text-right"
              noValidate
            >
              {/* Username */}
              <Controller
                control={form.control}
                name="username"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel
                      htmlFor="login-username"
                      className="text-[13px] font-bold text-white/95"
                    >
                      نام کاربری
                    </FieldLabel>
                    <div className="relative flex items-center">
                      <User
                        className="pointer-events-none absolute right-3.5 size-5 text-slate-200"
                        aria-hidden="true"
                      />
                      <Input
                        {...field}
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        dir="ltr"
                        placeholder="نام کاربری خود را وارد کنید"
                        aria-invalid={fieldState.invalid}
                        className="h-12 rounded-2xl border-white/35 bg-slate-900/55 pr-11 pl-4 text-right text-[14px] font-medium text-white placeholder:text-right placeholder:text-slate-300/75 focus-visible:border-white focus-visible:ring-white/30"
                      />
                    </div>
                    {fieldState.error && (
                      <FieldError className="text-xs font-semibold text-red-200">
                        {fieldState.error.message}
                      </FieldError>
                    )}
                  </Field>
                )}
              />

              {/* Password */}
              <Controller
                control={form.control}
                name="password"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel
                      htmlFor="login-password"
                      className="text-[13px] font-bold text-white/95"
                    >
                      رمز عبور
                    </FieldLabel>
                    <div className="relative flex items-center">
                      <Lock
                        className="pointer-events-none absolute right-3.5 size-5 text-slate-200"
                        aria-hidden="true"
                      />
                      <Input
                        {...field}
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        dir="ltr"
                        placeholder="رمز عبور خود را وارد کنید"
                        aria-invalid={fieldState.invalid}
                        className="h-12 rounded-2xl border-white/35 bg-slate-900/55 pr-11 pl-12 text-right text-[14px] font-medium text-white placeholder:text-right placeholder:text-slate-300/75 focus-visible:border-white focus-visible:ring-white/30"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
                        className="absolute left-1.5 min-h-[44px] min-w-[44px] text-slate-200 hover:bg-white/10 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                      </Button>
                    </div>
                    {fieldState.error && (
                      <FieldError className="text-xs font-semibold text-red-200">
                        {fieldState.error.message}
                      </FieldError>
                    )}
                  </Field>
                )}
              />

              {/* Remember me & Forgot Password */}
              <div className="flex items-center justify-between pt-0.5 text-[13px]">
                <Controller
                  control={form.control}
                  name="remember"
                  render={({ field }) => (
                    <Label
                      htmlFor="login-remember"
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 font-medium text-white/90"
                    >
                      <Checkbox
                        id="login-remember"
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                        className="border-white/50 bg-slate-900/60 data-[state=checked]:border-primary data-[state=checked]:bg-primary"
                      />
                      <span>مرا به خاطر بسپار</span>
                    </Label>
                  )}
                />

                <Button
                  type="button"
                  variant="link"
                  onClick={() => setForgotOpen(true)}
                  className="h-auto min-h-[44px] px-1 text-[13px] font-semibold text-sky-100 hover:text-white"
                >
                  فراموشی رمز عبور؟
                </Button>
              </div>

              {/* Error Banner */}
              {serverError && (
                <Alert
                  variant="destructive"
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-red-400/70 bg-red-950/75 px-3.5 py-2.5 text-red-200"
                >
                  <AlertCircle className="size-4 shrink-0 text-red-400" />
                  <AlertDescription className="text-[13px] font-bold text-red-200">
                    {serverError}
                  </AlertDescription>
                </Alert>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                variant="gradient"
                disabled={isSubmitting}
                className="dy-login-btn mt-1 h-12 w-full rounded-full text-[16px] font-extrabold"
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="size-5 animate-spin" />
                    <span>در حال ورود...</span>
                  </span>
                ) : (
                  "ورود"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>

      {/* Forgot Password Modal */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="border-white/25 bg-slate-900/95 text-slate-100 backdrop-blur-xl sm:max-w-md">
          <DialogHeader className="text-right">
            <DialogTitle className="text-lg font-extrabold text-white">
              تغییر یا بازیابی رمز عبور
            </DialogTitle>
            <DialogDescription className="pt-2 text-sm leading-7 text-slate-300">
              دانش‌یار یک سامانه خصوصی بدون ارسال ایمیل است. رمزهای عبور از طریق متغیرهای محیطی
              (Environment Variables) در پنل Vercel توسط مالک پروژه مدیریت می‌شوند.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-white/15 bg-slate-950/70 p-3 text-xs leading-6 text-slate-300">
            <p className="font-bold text-white">راهنمای تغییر رمز برای مالک:</p>
            <p className="mt-1">
              ۱. با دستور{" "}
              <code dir="ltr" className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-cyan-300">
                node scripts/hash-password.mjs
              </code>{" "}
              هش bcrypt بسازید.
            </p>
            <p>
              ۲. مقدار{" "}
              <code dir="ltr" className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-pink-300">
                GIRL_PASSWORD_HASH
              </code>{" "}
              یا{" "}
              <code dir="ltr" className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-cyan-300">
                BOY_PASSWORD_HASH
              </code>{" "}
              را در Vercel به‌روزرسانی و Redeploy کنید.
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setForgotOpen(false)}
              className="w-full sm:w-auto"
            >
              متوجه شدم
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
