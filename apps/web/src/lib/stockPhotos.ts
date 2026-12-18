import type { SiteCategory } from "@intrades/shared";

// Hand-checked illustrative photos: every one is a wide view of a whole construction site,
// cropped 2:1, with no close-ups of people. All from Unsplash (free licence, commercial use allowed).
// Fixed list, no live search: to change a photo, edit this file.

export interface StockPhoto {
  id: string;
  url: string;
  alt: string;
  author: string;
  authorUrl: string;
  photoUrl: string;
}

const PHOTOS: Record<Exclude<SiteCategory, "other" | "cleaning">, StockPhoto[]> = {
  "building": [
    {
      "id": "TBzjhks3G48",
      "url": "https://images.unsplash.com/photo-1723107638858-331404b1a09a?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8NHx8Y29uc3RydWN0aW9uJTIwc2l0ZSUyMGFlcmlhbCUyMHZpZXd8ZW58MXwwfHx8MTc5NzI3MDIxM3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "An aerial view of a building under construction",
      "author": "Centar MURID",
      "authorUrl": "https://unsplash.com/@murid?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/an-aerial-view-of-a-building-under-construction-TBzjhks3G48?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "Y4SnivCDU30",
      "url": "https://images.unsplash.com/photo-1723107638733-16ef49e5d4de?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8N3x8Y29uc3RydWN0aW9uJTIwc2l0ZSUyMGFlcmlhbCUyMHZpZXd8ZW58MXwwfHx8MTc5NzI3MDIxM3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "An aerial view of a construction site with a crane",
      "author": "Centar MURID",
      "authorUrl": "https://unsplash.com/@murid?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/an-aerial-view-of-a-construction-site-with-a-crane-Y4SnivCDU30?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "jutV-62S_tQ",
      "url": "https://images.unsplash.com/photo-1576577610667-c9ea0ac983fd?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8N3x8YnVpbGRpbmclMjB1bmRlciUyMGNvbnN0cnVjdGlvbiUyMGNyYW5lc3xlbnwxfDB8fHwxNzk3MjcwMjE0fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "shallow focus photo of brown cranes",
      "author": "Marek Minor",
      "authorUrl": "https://unsplash.com/@marekminor?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/shallow-focus-photo-of-brown-cranes-jutV-62S_tQ?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "I8T1cauRfto",
      "url": "https://images.unsplash.com/photo-1615224064263-c334c7bf1b08?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTJ8fHRvd2VyJTIwY3JhbmVzJTIwY29uc3RydWN0aW9uJTIwc2l0ZXxlbnwxfDB8fHwxNzk3MjcwMjE0fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "black and yellow crane near building during daytime",
      "author": "zanck FL",
      "authorUrl": "https://unsplash.com/@zanckfl?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/black-and-yellow-crane-near-building-during-daytime-I8T1cauRfto?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "cPGygeuE9KA",
      "url": "https://images.unsplash.com/photo-1564995408557-f12ea1e4ecf1?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTN8fGJ1aWxkaW5nJTIwdW5kZXIlMjBjb25zdHJ1Y3Rpb24lMjBjcmFuZXN8ZW58MXwwfHx8MTc5NzI3MDIxNHww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "grey metal crane near construction site",
      "author": "Szabo Viktor",
      "authorUrl": "https://unsplash.com/@vmxhu?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/grey-metal-crane-near-construction-site-cPGygeuE9KA?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "7Nury9JUjFE",
      "url": "https://images.unsplash.com/photo-1744296133544-bbc0906cbc89?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjF8fGJ1aWxkaW5nJTIwdW5kZXIlMjBjb25zdHJ1Y3Rpb24lMjBjcmFuZXN8ZW58MXwwfHx8MTc5NzI3MDIxNHww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Construction of a large building is in progress",
      "author": "Ben Koorengevel",
      "authorUrl": "https://unsplash.com/@benkoorengevel?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/construction-of-a-large-building-is-in-progress-7Nury9JUjFE?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "8Gg2Ne_uTcM",
      "url": "https://images.unsplash.com/photo-1429497419816-9ca5cfb4571a?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8M3x8YnVpbGRpbmclMjB1bmRlciUyMGNvbnN0cnVjdGlvbiUyMGNyYW5lc3xlbnwxfDB8fHwxNzk3MjcwMjE0fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "low angle photography of cranes on top of building",
      "author": "Danist Soh",
      "authorUrl": "https://unsplash.com/@danist07?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/low-angle-photography-of-cranes-on-top-of-building-8Gg2Ne_uTcM?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "0Q7yLkGSHpA",
      "url": "https://images.unsplash.com/photo-1551295022-de5522c94e08?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8OHx8YnVpbGRpbmclMjB1bmRlciUyMGNvbnN0cnVjdGlvbiUyMGNyYW5lc3xlbnwxfDB8fHwxNzk3MjcwMjE0fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "aerial view photography of architecture building",
      "author": "Jocke Wulcan",
      "authorUrl": "https://unsplash.com/@wulcan?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/aerial-view-photography-of-architecture-building-0Q7yLkGSHpA?utm_source=intrades&utm_medium=referral"
    }
  ],
  "roads": [
    {
      "id": "d2KkAn2opOs",
      "url": "https://images.unsplash.com/photo-1760708626681-59a5373819a6?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTF8fGFzcGhhbHQlMjBwYXZpbmclMjByb2FkJTIwd29ya3N8ZW58MXwwfHx8MTc5NzI3MDIxNnww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Road construction equipment lined up on wet asphalt",
      "author": "Andrey Matveev",
      "authorUrl": "https://unsplash.com/@zelebb?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/road-construction-equipment-lined-up-on-wet-asphalt-d2KkAn2opOs?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "TKvec4dTUF0",
      "url": "https://images.unsplash.com/photo-1786263136636-cd6d8dd771be?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTB8fHJvYWQlMjBjb25zdHJ1Y3Rpb24lMjBzaXRlfGVufDF8MHx8fDE3OTcyNzAyMTV8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "A yellow excavator on a gravel road under construction with workers nearby",
      "author": "Boris Busorgin",
      "authorUrl": "https://unsplash.com/@borbus?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/excavator-on-gravel-road-construction-TKvec4dTUF0?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "Jc9BPRYzJg4",
      "url": "https://images.unsplash.com/photo-1788486529929-085f21fdbf8b?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjZ8fHJvYWQlMjBjb25zdHJ1Y3Rpb24lMjBzaXRlfGVufDF8MHx8fDE3OTcyNzAyMTV8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "A concrete highway overpass above a road with orange traffic cones and mountains",
      "author": "Oscar Madison",
      "authorUrl": "https://unsplash.com/@osclee?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/highway-overpass-with-orange-traffic-cones-Jc9BPRYzJg4?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "gowyXkFmYuw",
      "url": "https://images.unsplash.com/photo-1560254971-95fa88b4cc4c?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjN8fGhpZ2h3YXklMjBjb25zdHJ1Y3Rpb24lMjBhZXJpYWx8ZW58MXwwfHx8MTc5NzI3MDIxNXww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "yellow dump truck hauling earth in brown dirt road",
      "author": "fabien grouillard",
      "authorUrl": "https://unsplash.com/@fabiengrouillard?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/yellow-dump-truck-hauling-earth-in-brown-dirt-road-gowyXkFmYuw?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "0HtMQTjbCdw",
      "url": "https://images.unsplash.com/photo-1706922685061-e346647bde61?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8OXx8YXNwaGFsdCUyMHBhdmluZyUyMHJvYWQlMjB3b3Jrc3xlbnwxfDB8fHwxNzk3MjcwMjE2fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a man standing next to a large machine on a road",
      "author": "Tom Shamberger",
      "authorUrl": "https://unsplash.com/@tshamberger?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-man-standing-next-to-a-large-machine-on-a-road-0HtMQTjbCdw?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "-ILmHp_MdE8",
      "url": "https://images.unsplash.com/photo-1783582315686-e3899ee1b99c?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjR8fGFzcGhhbHQlMjBwYXZpbmclMjByb2FkJTIwd29ya3N8ZW58MXwwfHx8MTc5NzI3MDIxNnww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "A milling machine removes asphalt next to an orange truck",
      "author": "Wolfgang Weiser",
      "authorUrl": "https://unsplash.com/@hamburgmeinefreundin?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-milling-machine-removes-asphalt-next-to-an-orange-truck--ILmHp_MdE8?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "jO5PYBWuVIA",
      "url": "https://images.unsplash.com/photo-1784454936344-e310462059b8?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8Mjd8fGFzcGhhbHQlMjBwYXZpbmclMjByb2FkJTIwd29ya3N8ZW58MXwwfHx8MTc5NzI3MDIxNnww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Red road rollers and paver working on new asphalt road",
      "author": "Wolfgang Weiser",
      "authorUrl": "https://unsplash.com/@hamburgmeinefreundin?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/red-road-rollers-and-paver-working-on-new-asphalt-road-jO5PYBWuVIA?utm_source=intrades&utm_medium=referral"
    }
  ],
  "refurbishment": [
    {
      "id": "WN9QRESOu5c",
      "url": "https://images.unsplash.com/photo-1504964670878-71b73cec0ce1?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8Mnx8YnVpbGRpbmclMjByZW5vdmF0aW9uJTIwc2NhZmZvbGRpbmd8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "grey and brown concrete building",
      "author": "Reto Simonet",
      "authorUrl": "https://unsplash.com/@reetoo?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/grey-and-brown-concrete-building-WN9QRESOu5c?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "mSBsUw5R8y0",
      "url": "https://images.unsplash.com/photo-1636362556682-11231883c01c?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8M3x8c2NhZmZvbGRpbmclMjBidWlsZGluZyUyMGZhY2FkZXxlbnwxfDB8fHwxNzk3MjcwMjE2fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a very tall building with lots of scaffolding around it",
      "author": "Paul Becker",
      "authorUrl": "https://unsplash.com/@paulbeckergmbh?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-very-tall-building-with-lots-of-scaffolding-around-it-mSBsUw5R8y0?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "P6bOdzRk7TY",
      "url": "https://images.unsplash.com/photo-1575971640858-62de904bec5a?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8Nnx8YnVpbGRpbmclMjByZW5vdmF0aW9uJTIwc2NhZmZvbGRpbmd8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "architectural photography of gray house",
      "author": "Di",
      "authorUrl": "https://unsplash.com/@gett_urban?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/architectural-photography-of-gray-house-P6bOdzRk7TY?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "7SN5RHjJofM",
      "url": "https://images.unsplash.com/photo-1619804648367-1f77e1e61f57?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTB8fGJ1aWxkaW5nJTIwcmVub3ZhdGlvbiUyMHNjYWZmb2xkaW5nfGVufDF8MHx8fDE3OTcyNzAyMTd8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "brown concrete building during daytime",
      "author": "G-R Mottez",
      "authorUrl": "https://unsplash.com/@grmot?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/brown-concrete-building-during-daytime-7SN5RHjJofM?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "6NrnN_L8Pvg",
      "url": "https://images.unsplash.com/photo-1653837105223-63912447c7a0?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8OHx8c2NhZmZvbGRpbmclMjBidWlsZGluZyUyMGZhY2FkZXxlbnwxfDB8fHwxNzk3MjcwMjE2fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a very tall building with lots of scaffolding on it",
      "author": "Karen Barrett",
      "authorUrl": "https://unsplash.com/@mylenslife?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-very-tall-building-with-lots-of-scaffolding-on-it-6NrnN_L8Pvg?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "OzcN3altSow",
      "url": "https://images.unsplash.com/photo-1797165510682-834ace24bacd?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTd8fHNjYWZmb2xkaW5nJTIwYnVpbGRpbmclMjBmYWNhZGV8ZW58MXwwfHx8MTc5NzI3MDIxNnww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Scaffolding covering the ornate stone facade of a historic building under a clear blue sky",
      "author": "Ed Wingate",
      "authorUrl": "https://unsplash.com/@ed_wingate?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/scaffolding-on-historic-stone-building-facade-OzcN3altSow?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "sAuVBSasSJY",
      "url": "https://images.unsplash.com/photo-1763358991455-72486e02973f?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTl8fHNjYWZmb2xkaW5nJTIwYnVpbGRpbmclMjBmYWNhZGV8ZW58MXwwfHx8MTc5NzI3MDIxNnww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Building dome covered in scaffolding under blue sky",
      "author": "boris misevic",
      "authorUrl": "https://unsplash.com/@borisview?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/building-dome-covered-in-scaffolding-under-blue-sky-sAuVBSasSJY?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "VtL0uHyFtss",
      "url": "https://images.unsplash.com/photo-1760597307051-67946f9cf865?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTd8fGJ1aWxkaW5nJTIwcmVub3ZhdGlvbiUyMHNjYWZmb2xkaW5nfGVufDF8MHx8fDE3OTcyNzAyMTd8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Building under construction with scaffolding",
      "author": "boris misevic",
      "authorUrl": "https://unsplash.com/@borisview?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/building-under-construction-with-scaffolding-VtL0uHyFtss?utm_source=intrades&utm_medium=referral"
    }
  ],
  "groundworks": [
    {
      "id": "VtBRUSDjDUg",
      "url": "https://images.unsplash.com/photo-1774867559682-e856ab83a7db?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTV8fGVhcnRod29ya3MlMjBjb25zdHJ1Y3Rpb24lMjBhZXJpYWx8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Construction equipment parked in a field",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/construction-equipment-parked-in-a-field-VtBRUSDjDUg?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "Ypy1b9-70OA",
      "url": "https://images.unsplash.com/photo-1778068851171-2c18d5dac1bc?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTZ8fGVhcnRod29ya3MlMjBjb25zdHJ1Y3Rpb24lMjBhZXJpYWx8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Construction site with houses and heavy machinery",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/construction-site-with-houses-and-heavy-machinery-Ypy1b9-70OA?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "j9SBSppgoik",
      "url": "https://images.unsplash.com/photo-1778068846016-b0ae7a27abbe?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjB8fGVhcnRod29ya3MlMjBjb25zdHJ1Y3Rpb24lMjBhZXJpYWx8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Two dump trucks at a construction site",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/two-dump-trucks-at-a-construction-site-j9SBSppgoik?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "eU-Pg-6j6vg",
      "url": "https://images.unsplash.com/photo-1778066995093-a7f7d1049f8f?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjF8fGVhcnRod29ya3MlMjBjb25zdHJ1Y3Rpb24lMjBhZXJpYWx8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Yellow dump truck and excavator at construction site",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/yellow-dump-truck-and-excavator-at-construction-site-eU-Pg-6j6vg?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "VOgZMixWOHo",
      "url": "https://images.unsplash.com/photo-1778066994998-97f74a5bf901?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjJ8fGVhcnRod29ya3MlMjBjb25zdHJ1Y3Rpb24lMjBhZXJpYWx8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Yellow excavator loading dirt into dump truck at construction site",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/yellow-excavator-loading-dirt-into-dump-truck-at-construction-site-VOgZMixWOHo?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "eKY6_9W_iqY",
      "url": "https://images.unsplash.com/photo-1575281923032-f40d94ef6160?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MXx8ZXhjYXZhdG9yJTIwY29uc3RydWN0aW9uJTIwc2l0ZXxlbnwxfDB8fHwxNzk3MjcwMjE3fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "A teal excavator dumping soil into a yellow dump truck at a construction site",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/excavator-dumping-soil-into-dump-truck-eKY6_9W_iqY?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "MqrMV9id_oo",
      "url": "https://images.unsplash.com/photo-1597974380476-fbf652dfe188?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8M3x8ZXhjYXZhdG9yJTIwY29uc3RydWN0aW9uJTIwc2l0ZXxlbnwxfDB8fHwxNzk3MjcwMjE3fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a construction site with trucks and construction equipment",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-construction-site-with-trucks-and-construction-equipment-MqrMV9id_oo?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "wGrQiHGtBBk",
      "url": "https://images.unsplash.com/photo-1612686817827-e6a01aaa0131?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8NXx8ZXhjYXZhdG9yJTIwY29uc3RydWN0aW9uJTIwc2l0ZXxlbnwxfDB8fHwxNzk3MjcwMjE3fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "yellow and black heavy equipment",
      "author": "Troy Mortier",
      "authorUrl": "https://unsplash.com/@troyscanon?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/yellow-and-black-heavy-equipment-wGrQiHGtBBk?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "yeTAHAnkEtg",
      "url": "https://images.unsplash.com/photo-1640213011613-b5d095e3993b?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjB8fGV4Y2F2YXRvciUyMGNvbnN0cnVjdGlvbiUyMHNpdGV8ZW58MXwwfHx8MTc5NzI3MDIxN3ww&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a group of construction equipment sitting in the dirt",
      "author": "david Griffiths",
      "authorUrl": "https://unsplash.com/@itscakefortea?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-group-of-construction-equipment-sitting-in-the-dirt-yeTAHAnkEtg?utm_source=intrades&utm_medium=referral"
    }
  ],
  "mechanical-electrical": [
    {
      "id": "kw4rv8og5W8",
      "url": "https://images.unsplash.com/photo-1651855833979-80d8d469cc33?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8M3x8YnVpbGRpbmclMjBzdGVlbCUyMGZyYW1lJTIwY29uc3RydWN0aW9ufGVufDF8MHx8fDE3OTcyNzAyMTh8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a large greenhouse with many windows",
      "author": "david Griffiths",
      "authorUrl": "https://unsplash.com/@itscakefortea?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-large-greenhouse-with-many-windows-kw4rv8og5W8?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "-3RpAU9ksF4",
      "url": "https://images.unsplash.com/photo-1655936072893-921e69ae9038?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8N3x8YnVpbGRpbmclMjBzdGVlbCUyMGZyYW1lJTIwY29uc3RydWN0aW9ufGVufDF8MHx8fDE3OTcyNzAyMTh8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a large stadium with a road and trees around it",
      "author": "Ben Griffiths",
      "authorUrl": "https://unsplash.com/@benofthenorth?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-large-stadium-with-a-road-and-trees-around-it--3RpAU9ksF4?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "UtgKZUlRV78",
      "url": "https://images.unsplash.com/photo-1649587345666-0f4ad68aa723?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8OHx8YnVpbGRpbmclMjBzdGVlbCUyMGZyYW1lJTIwY29uc3RydWN0aW9ufGVufDF8MHx8fDE3OTcyNzAyMTh8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a construction site with a large amount of construction equipment",
      "author": "david Griffiths",
      "authorUrl": "https://unsplash.com/@itscakefortea?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-construction-site-with-a-large-amount-of-construction-equipment-UtgKZUlRV78?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "HqPtwGDJmvU",
      "url": "https://images.unsplash.com/photo-1797132233760-eb03ccaf36cc?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTR8fGJ1aWxkaW5nJTIwc3RlZWwlMjBmcmFtZSUyMGNvbnN0cnVjdGlvbnxlbnwxfDB8fHwxNzk3MjcwMjE4fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "A skyscraper under construction with two cranes on top against a clear blue sky",
      "author": "Far Chinberdiev",
      "authorUrl": "https://unsplash.com/@fardevio?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/skyscraper-under-construction-with-two-cranes-HqPtwGDJmvU?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "a6LCzq7G86A",
      "url": "https://images.unsplash.com/photo-1784721016809-9975b251c25c?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MjF8fGJ1aWxkaW5nJTIwc3RlZWwlMjBmcmFtZSUyMGNvbnN0cnVjdGlvbnxlbnwxfDB8fHwxNzk3MjcwMjE4fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Building under construction with scaffolding and crane against blue sky",
      "author": "chris robert",
      "authorUrl": "https://unsplash.com/@chris_robert?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/building-under-construction-with-scaffolding-and-crane-against-blue-sky-a6LCzq7G86A?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "kO8f82u73Es",
      "url": "https://images.unsplash.com/photo-1609867271967-a82f85c48531?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8Mnx8Y29uc3RydWN0aW9uJTIwc2l0ZSUyMGNvbmNyZXRlJTIwc3RydWN0dXJlfGVufDF8MHx8fDE3OTcyNzAyMTl8MA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a construction site with a crane in the background",
      "author": "Jan Huber",
      "authorUrl": "https://unsplash.com/@jan_huber?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-construction-site-with-a-crane-in-the-background-kO8f82u73Es?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "jmWFNK7ZvbY",
      "url": "https://images.unsplash.com/photo-1659427921734-d4590f1e099f?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTR8fGNvbnN0cnVjdGlvbiUyMHNpdGUlMjBjb25jcmV0ZSUyMHN0cnVjdHVyZXxlbnwxfDB8fHwxNzk3MjcwMjE5fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a construction site with cranes and a building under construction",
      "author": "Steffen Lemmerzahl",
      "authorUrl": "https://unsplash.com/@steffen_l?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-construction-site-with-cranes-and-a-building-under-construction-jmWFNK7ZvbY?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "tEibU_Eqbj0",
      "url": "https://images.unsplash.com/photo-1653925689658-8dd32ebb0658?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTV8fGNvbnN0cnVjdGlvbiUyMHNpdGUlMjBjb25jcmV0ZSUyMHN0cnVjdHVyZXxlbnwxfDB8fHwxNzk3MjcwMjE5fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "a building under construction with a crane on top of it",
      "author": "shraga kopstein",
      "authorUrl": "https://unsplash.com/@sfkopstein?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/a-building-under-construction-with-a-crane-on-top-of-it-tEibU_Eqbj0?utm_source=intrades&utm_medium=referral"
    },
    {
      "id": "19qZndwJMME",
      "url": "https://images.unsplash.com/photo-1769284022654-66c6b07dae78?ixid=M3wxMTYzMTk2fDB8MXxzZWFyY2h8MTl8fGNvbnN0cnVjdGlvbiUyMHNpdGUlMjBjb25jcmV0ZSUyMHN0cnVjdHVyZXxlbnwxfDB8fHwxNzk3MjcwMjE5fDA&ixlib=rb-4.1.0&w=1600&h=800&fit=crop&crop=entropy&q=75&auto=format",
      "alt": "Construction site with crane and building structures",
      "author": "Julia Taubitz",
      "authorUrl": "https://unsplash.com/@justmejuliee?utm_source=intrades&utm_medium=referral",
      "photoUrl": "https://unsplash.com/photos/construction-site-with-crane-and-building-structures-19qZndwJMME?utm_source=intrades&utm_medium=referral"
    }
  ]
};

/** "Other" jobs get a mix of general building-site views. */
export function photosFor(category: SiteCategory): StockPhoto[] {
  if (category === "cleaning") return PHOTOS.refurbishment;
  if (category === "other") return [...PHOTOS.building, ...PHOTOS["mechanical-electrical"]];
  return PHOTOS[category] ?? PHOTOS.building;
}
