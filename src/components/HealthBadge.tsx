"use client";

import { useEffect, useState } from "react";

export function HealthBadge() {
  const [up, setUp] = useState(false);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/health`)
      .then((res) => {
        if (!res.ok) {
          setUp(true);
        }
      })
      .catch(() => setUp(false));
  }, []);

  return <span className="text-sm">API: {up ? "up" : "down"}</span>;
}
