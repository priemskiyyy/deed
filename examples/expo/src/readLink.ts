/** What a link wants, such as `deednotes://run/notes.open?note=2`. `null` for one that is about something else. */
export const readLink = (link: string | null) => {
  if (link === null || !URL.canParse(link)) {
    return null;
  }

  const { hostname, pathname, searchParams } = new URL(link);

  if (hostname !== "run") {
    return null;
  }

  return {
    action: pathname.slice(1),
    input: Object.fromEntries(searchParams),
  };
};
