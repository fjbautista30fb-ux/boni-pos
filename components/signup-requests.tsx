"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/management/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { reviewSignup } from "@/server/users/review-signup";
import type { AdminUser } from "@/types/admin-user";

type Review = { user: AdminUser; decision: "approve" | "reject" };

export function SignupRequests({
  requests,
  onUserUpdated,
}: {
  requests: AdminUser[];
  onUserUpdated: (user: AdminUser) => void;
}) {
  const [review, setReview] = useState<Review | null>(null);

  async function confirmReview() {
    if (!review) return;

    const { user, decision } = review;
    const result = await reviewSignup({ id: user.id, decision });

    if (!result.success) {
      toast.error(
        decision === "approve" ? "Could not approve" : "Could not reject",
        { description: result.error },
      );
      return;
    }

    toast.success(decision === "approve" ? "Seller approved" : "Request rejected", {
      description: user.name ?? user.email ?? "",
    });
    onUserUpdated(result.data);
  }

  if (requests.length === 0) return null;

  const label = review?.user.name ?? review?.user.email ?? "";

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Signup requests</CardTitle>
          <CardDescription>
            Sellers who signed up and confirmed their email. Approving makes
            them active and turns on the store they asked for.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {requests.map((user) => (
            <div
              key={user.id}
              className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2 font-medium">
                  {user.name ?? "—"}
                  {user.status === "rejected" ? (
                    <Badge variant="secondary">Rejected</Badge>
                  ) : null}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email ?? "—"}
                </span>
                <span className="text-xs text-muted-foreground">
                  Store: {user.requested_store_name ?? "none requested"}
                </span>
              </div>
              <div className="flex gap-2">
                {user.status === "pending" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setReview({ user, decision: "reject" })}
                  >
                    Reject
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  onClick={() => setReview({ user, decision: "approve" })}
                >
                  Approve
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(review)}
        onOpenChange={(open) => {
          if (!open) setReview(null);
        }}
        title={review?.decision === "approve" ? "Approve seller?" : "Reject request?"}
        description={
          review?.decision === "approve"
            ? `Approve "${label}"? They can log in right away and "${review?.user.requested_store_name ?? "their store"}" becomes active.`
            : `Reject "${label}"? They will not be able to use the app. You can still approve them later.`
        }
        confirmLabel={review?.decision === "approve" ? "Approve" : "Reject"}
        destructive={review?.decision === "reject"}
        onConfirm={confirmReview}
      />
    </div>
  );
}
