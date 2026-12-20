"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export function ModalDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Open modal
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Unlock every prompt"
        description="Focus is trapped inside. Press Escape or click the backdrop to close."
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
        >
          <Input label="Email" type="email" placeholder="you@studio.com" />
          <Button type="submit">Continue</Button>
        </form>
      </Modal>
    </>
  );
}

export function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" onClick={() => toast("Prompt copied to clipboard")}>
        Success toast
      </Button>
      <Button variant="outline" onClick={() => toast("Something went wrong. Try again.", "error")}>
        Error toast
      </Button>
      <Button variant="outline" onClick={() => toast("Check your inbox for a login link.", "info")}>
        Info toast
      </Button>
    </div>
  );
}

export function LoadingDemo() {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      loading={loading}
      onClick={() => {
        setLoading(true);
        setTimeout(() => setLoading(false), 1500);
      }}
    >
      {loading ? "Redirecting…" : "Click for loading state"}
    </Button>
  );
}
