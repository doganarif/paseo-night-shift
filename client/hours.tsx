import { Modal, SettingsCard, SettingsSelect } from "@getpaseo/plugin/client/ui";
import type { Shift } from "../shared/shift";

const HOURS = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);
const JOB_COUNTS = ["1", "2", "3", "5", "8"];
const RESERVES = ["0", "10", "20", "30", "40", "50"];

/** Select options that always hold the saved value, even one the list does not offer. */
function options(values: readonly string[], current: string, label = (value: string) => value) {
  const all = values.includes(current) ? values : [current, ...values];
  return all.map((value) => ({ label: label(value), value }));
}

interface HoursProps {
  shift: Shift;
  onChange(patch: Partial<Shift>): void;
  onClose(): void;
}

export function Hours({ shift, onChange, onClose }: HoursProps) {
  return (
    <Modal
      title="Shift hours"
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Content>
        <SettingsCard>
          <SettingsSelect
            label="Starts"
            hint="On the clock of the host that runs the daemon."
            value={shift.start}
            options={options(HOURS, shift.start)}
            onValueChange={(start) => onChange({ start })}
          />
          <SettingsSelect
            label="Ends"
            hint="A job still running then finishes its turn."
            value={shift.end}
            options={options(HOURS, shift.end)}
            onValueChange={(end) => onChange({ end })}
          />
          <SettingsSelect
            label="Jobs per night"
            value={String(shift.maxJobs)}
            options={options(JOB_COUNTS, String(shift.maxJobs))}
            onValueChange={(maxJobs) => onChange({ maxJobs: Number(maxJobs) })}
          />
          <SettingsSelect
            label="Reserve"
            hint="A job starts only while every limit is this far under even use."
            value={String(shift.reserve)}
            options={options(RESERVES, String(shift.reserve), (points) => `${points} points`)}
            onValueChange={(reserve) => onChange({ reserve: Number(reserve) })}
          />
        </SettingsCard>
      </Modal.Content>
    </Modal>
  );
}
