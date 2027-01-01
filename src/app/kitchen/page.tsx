"use client";

import OtpAuthGate from "@/components/OtpAuthGate";
import KitchenBoard from "@/components/KitchenBoard";

export default function KitchenPage() {
  return (
    <OtpAuthGate mode="kitchen">
      {({ staff, handleSignOut }) => (
        <KitchenBoard
          staffLabel={
            staff ? `${staff.name} (${staff.staffId})` : "Kitchen Staff"
          }
          onSignOut={handleSignOut}
        />
      )}
    </OtpAuthGate>
  );
}