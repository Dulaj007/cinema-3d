import type { Plan } from "../hall/layout";

export interface Hall {
  id: string;
  name: string;
  plan: Plan;
  seats: number;
}

/** A cinema, as the site shows it. */
export interface Cinema {
  id: string;
  name: string;
  short: string;
  town: string;
  /** One entry per line. */
  address: string[];
  region: string;
  phone: string;
  email: string;
  whatsapp: string;
  directions: string;
  lat: number | null;
  lng: number | null;
  about: string;
  equipment: string[];
  picture: string;
  /** Does not exist, and says so. */
  sample: boolean;
  halls: Hall[];
}

/** Stands in while no cinema is open, so that pages need no second version. */
export const NOWHERE: Cinema = {
  id: "",
  name: "",
  short: "",
  town: "",
  address: [],
  region: "",
  phone: "",
  email: "",
  whatsapp: "",
  directions: "",
  lat: null,
  lng: null,
  about: "",
  equipment: [],
  picture: "",
  sample: false,
  halls: [],
};
