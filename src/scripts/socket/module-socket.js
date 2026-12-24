import { MODULE_ID } from "../constants.js";

const registered = new Map();

/** Register a native V14 query. Only an active GM may control another user's screen. */
export function registerQuery(action, handler) {
  const name = MODULE_ID + "." + action;
  if (name in CONFIG.queries) throw new Error("Query already registered: " + name);
  const receive = async (payload, { user } = {}) => {
    const caller = game.users.get(typeof user === "string" ? user : user?.id);
    if (!caller?.active || !caller.isGM) throw new Error("Scene Transitions requires an active GM.");
    if (!payload || typeof payload !== "object" || Array.isArray(payload))
      throw new TypeError("Expected a query object.");
    if (game.settings.get(MODULE_ID, "debug"))
      console.debug("Scene Transitions |", name, payload.action ?? "play", caller.id);
    return handler(payload);
  };
  CONFIG.queries[name] = receive;
  registered.set(name, receive);
}

function queryName(action) {
  const name = MODULE_ID + "." + action;
  if (!game.ready || !game.user.isGM || !game.user.active) throw new Error("Only a ready GM can dispatch transitions.");
  if (!registered.has(name) || registered.get(name) !== CONFIG.queries[name])
    throw new Error("Unknown transition query.");
  return name;
}

function activeUser(userId) {
  const target = game.users.get(userId);
  if (!target?.active) throw new Error("Inactive user: " + userId);
  return target;
}

/** Send a named native query, including to the initiating GM. */
async function executeAsUser(action, userId, payload) {
  return activeUser(userId).query(queryName(action), payload, { timeout: 10000 });
}

/** Dispatch once to each selected active user. */
async function executeForUsers(action, userIds, payload) {
  const name = queryName(action);
  const targets = [...new Set(userIds)].map(activeUser);
  return foundry.documents.User.queryMany(targets, name, payload, { timeout: 10000 });
}

/** Diagnostics and named Foundry queries exposed at api.socket. */
export const moduleSocket = {
  provider: "foundry",
  /** True when core is ready and the query handlers are registered. */
  get active() {
    return Boolean(game.ready && registered.size);
  },
  /** Query one connected user. */
  executeAsUser,
  /** Query a set of connected users. */
  executeForUsers,
};
