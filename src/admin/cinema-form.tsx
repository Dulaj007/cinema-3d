import { saveCinema } from "@/app/admin/(panel)/cinemas/actions";
import type { CinemaRow } from "@/db/schema";
import { Area, Form, Submit, Switch, Text } from "./form";
import { Card } from "./parts";
import { PictureField } from "./picture";

export function CinemaForm({ cinema }: { cinema?: CinemaRow }) {
  return (
    <Form action={saveCinema} className="grid items-start gap-4 md:gap-5 lg:grid-cols-2">
      <input type="hidden" name="id" value={cinema?.id ?? ""} />
      <Card title="The cinema">
        <div className="grid gap-5 sm:grid-cols-2">
          <Text
            name="name"
            label="Name"
            defaultValue={cinema?.name}
            maxLength={80}
            className="sm:col-span-2"
          />
          <Text
            name="short"
            label="Short name"
            defaultValue={cinema?.short}
            maxLength={30}
            hint="For small places, like a ticket."
          />
          <Text name="town" label="Town" defaultValue={cinema?.town} maxLength={60} />
          <Area
            name="address"
            label="Address"
            defaultValue={cinema?.address}
            rows={3}
            hint="One part on each line."
            className="sm:col-span-2"
          />
          <Text name="region" label="Province" defaultValue={cinema?.region} />
          <Text
            name="position"
            label="Position"
            placeholder="7.0181, 80.4927"
            defaultValue={
              cinema?.lat != null && cinema.lng != null
                ? `${cinema.lat}, ${cinema.lng}`
                : ""
            }
            hint="In Google Maps: press long on the door, then copy both numbers."
          />
          <Text
            name="directions"
            label="Link to the map"
            placeholder="https://maps.app.goo.gl/…"
            defaultValue={cinema?.directions}
            className="sm:col-span-2"
          />
          <Area
            name="about"
            label="About it"
            defaultValue={cinema?.about}
            rows={4}
            hint="Parking, the lift, what is next door."
            className="sm:col-span-2"
          />
          <Area
            name="equipment"
            label="What it has"
            defaultValue={cinema?.equipment.join("\n")}
            rows={4}
            placeholder={"2K projection\nDolby 7.1 sound"}
            hint="One on each line."
            className="sm:col-span-2"
          />
        </div>
      </Card>
      <div className="grid gap-4 md:gap-5">
        <Card title="Contact">
          <div className="grid gap-5">
            <Text name="phone" label="Phone" type="tel" defaultValue={cinema?.phone} />
            <Text name="email" label="Email" type="email" defaultValue={cinema?.email} />
            <Text
              name="whatsapp"
              label="WhatsApp link"
              placeholder="https://wa.me/94…"
              defaultValue={cinema?.whatsapp}
            />
          </div>
        </Card>
        <Card title="On the site">
          <div className="grid gap-5">
            <PictureField
              name="picture"
              label="Photo"
              value={cinema?.picture}
              ratio="16 / 10"
              hint="The building or the foyer. Can stay empty."
            />
            <Text
              name="sort"
              label="Place in the list"
              inputMode="numeric"
              defaultValue={cinema?.sort ?? 0}
              hint="The smallest number comes first, and is what new visitors see."
            />
            <Switch
              name="active"
              label="Visible"
              defaultChecked={cinema?.active ?? true}
              hint="Switched off, nobody can choose it or buy tickets for it."
            />
          </div>
        </Card>
        <Submit className="w-full">{cinema ? "Save" : "Add the cinema"}</Submit>
      </div>
    </Form>
  );
}
