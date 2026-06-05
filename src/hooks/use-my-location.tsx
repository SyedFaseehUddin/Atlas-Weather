import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { reverseGeocode } from "@/lib/weather.functions";

/**
 * Returns a `locate()` callback that asks the browser for the user's position,
 * reverse-geocodes it to a place name, and navigates to /explore. All failure
 * modes (no geolocation, permission denied, lookup error) surface as toasts so
 * the action is never silent. Shared by the landing and explore pages.
 */
export function useMyLocation() {
  const navigate = useNavigate();
  const reverse = useServerFn(reverseGeocode);

  return () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation isn't available on this device.");
      return;
    }
    const id = toast.loading("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const r = await reverse({ data: { lat: latitude, lon: longitude } });
          toast.dismiss(id);
          navigate({
            to: "/explore",
            search: {
              lat: latitude,
              lon: longitude,
              name: `${r.name}${r.country ? ", " + r.country : ""}`,
            },
          });
        } catch {
          toast.dismiss(id);
          toast.error("Couldn't look up your location.");
        }
      },
      (err) => {
        toast.dismiss(id);
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Enable it in your browser settings."
            : "Couldn't get your location.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };
}
