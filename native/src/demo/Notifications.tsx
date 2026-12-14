import React from "@rbxts/react";
import { Box, Button, Text } from "../components/ui";

type Frequency = "All" | "Mentions" | "Off";

export function Card() {
  const [frequency, setFrequency] = React.useState<Frequency>("Mentions");
  const [digest, setDigest] = React.useState(true);
  const [saved, setSaved] = React.useState(false);

  function selectFrequency(selection: Frequency) {
    if (selection !== frequency) {
      setFrequency(selection);
      setSaved(false);
    }
  }

  return (
    <Box className="w-full h-full flex flex-col gap-5 rounded-2xl border border-zinc-700 bg-zinc-900 p-5 sm:px-6">
      <Box className="w-full h-14 flex flex-col gap-1">
        <Text className="w-full h-7 text-xl font-semibold text-zinc-50">
          Notifications
        </Text>
        <Text className="w-full h-6 text-sm text-zinc-300">
          Choose when to get alerts.
        </Text>
      </Box>
      <Box className="w-full h-12 flex flex-row items-center gap-1 rounded-xl bg-zinc-950 p-1">
        <Button
          key="All"
          className={
            frequency === "All"
              ? "flex-1 h-10 rounded-lg bg-emerald-900 text-sm font-semibold text-emerald-100 hover:bg-emerald-800"
              : "flex-1 h-10 rounded-lg bg-zinc-950 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
          }
          onClick={() => selectFrequency("All")}
        >
          All
        </Button>
        <Button
          key="Mentions"
          className={
            frequency === "Mentions"
              ? "flex-1 h-10 rounded-lg bg-emerald-900 text-sm font-semibold text-emerald-100 hover:bg-emerald-800"
              : "flex-1 h-10 rounded-lg bg-zinc-950 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
          }
          onClick={() => selectFrequency("Mentions")}
        >
          Mentions
        </Button>
        <Button
          key="Off"
          className={
            frequency === "Off"
              ? "flex-1 h-10 rounded-lg bg-emerald-900 text-sm font-semibold text-emerald-100 hover:bg-emerald-800"
              : "flex-1 h-10 rounded-lg bg-zinc-950 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
          }
          onClick={() => selectFrequency("Off")}
        >
          Off
        </Button>
      </Box>
      <Box className="w-full h-[72px] flex flex-row items-center gap-3">
        <Box className="flex-1 h-12 flex flex-col gap-1">
          <Text className="w-full h-6 text-base font-medium text-zinc-50">
            Weekly digest
          </Text>
          <Text className="w-full h-5 text-sm text-zinc-400">
            A recap every Monday.
          </Text>
        </Box>
        <Button
          key="Digest"
          className={
            digest
              ? "w-11 h-6 flex flex-row items-center justify-between rounded-full bg-emerald-400 p-1 hover:bg-emerald-300"
              : "w-11 h-6 flex flex-row items-center justify-between rounded-full bg-zinc-600 p-1 hover:bg-zinc-500"
          }
          onClick={() => {
            setDigest(!digest);
            setSaved(false);
          }}
        >
          <Box
            className={
              digest ? "size-4 rounded-full" : "size-4 rounded-full bg-zinc-50"
            }
          />
          <Box
            className={
              digest
                ? "size-4 rounded-full bg-emerald-950"
                : "size-4 rounded-full"
            }
          />
        </Button>
      </Box>
      <Button
        key="Save"
        className="w-full h-11 rounded-xl bg-emerald-400 text-sm font-semibold text-emerald-950 hover:bg-emerald-300"
        onClick={() => setSaved(true)}
      >
        {saved ? "Saved" : "Save changes"}
      </Button>
    </Box>
  );
}
