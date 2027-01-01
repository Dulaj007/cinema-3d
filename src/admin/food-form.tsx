import { saveFood } from "@/app/admin/(panel)/food/actions";
import type { FoodRow } from "@/db/schema";
import { Form, Submit, Switch, Text } from "./form";
import { Card, Cinemas } from "./parts";
import { PictureField } from "./picture";

export function FoodForm({
  food,
  kinds,
  cinemas,
}: {
  food?: FoodRow;
  /** Headings that are in use already. */
  kinds: string[];
  cinemas: { id: string; name: string }[];
}) {
  return (
    <Form action={saveFood} className="grid items-start gap-4 md:gap-5 lg:grid-cols-2">
      <input type="hidden" name="id" value={food?.id ?? ""} />
      <Card>
        <div className="grid gap-5 sm:grid-cols-2">
          <Text
            name="name"
            label="Name"
            defaultValue={food?.name}
            maxLength={60}
            className="sm:col-span-2"
          />
          <Text
            name="text"
            label="A few words"
            placeholder="Large, with butter."
            defaultValue={food?.text}
            maxLength={200}
            className="sm:col-span-2"
          />
          <Text
            name="price"
            label="Price in rupees"
            inputMode="numeric"
            defaultValue={food?.price}
          />
          <Text
            name="kind"
            label="Heading"
            list="kinds"
            placeholder="Popcorn"
            defaultValue={food?.kind}
            maxLength={30}
            hint="Everything with the same one stands together."
          />
          <datalist id="kinds">
            {kinds.map((kind) => (
              <option key={kind} value={kind} />
            ))}
          </datalist>
          <Text
            name="sort"
            label="Place in the list"
            inputMode="numeric"
            defaultValue={food?.sort ?? 0}
            hint="The smallest number comes first."
          />
          <Switch
            name="active"
            label="Can be ordered"
            defaultChecked={food?.active ?? true}
            className="self-center"
          />
          <Switch
            name="asked"
            label="Offer it while people book"
            hint="Otherwise it is only on the page with the menu."
            defaultChecked={food?.asked ?? true}
            className="sm:col-span-2"
          />
          <Cinemas all={cinemas} of={food?.cinemas} className="sm:col-span-2" />
        </div>
      </Card>
      <div className="grid gap-4 md:gap-5">
        <Card>
          <PictureField
            name="picture"
            label="Picture"
            value={food?.picture}
            ratio="1 / 1"
            most={1400}
            className="mx-auto max-w-sm"
            hint="Square, on a dark background it looks best."
          />
        </Card>
        <Submit className="w-full">{food ? "Save" : "Put it on the menu"}</Submit>
      </div>
    </Form>
  );
}
