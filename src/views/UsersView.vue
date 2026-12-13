<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import UserAccountForm from "@/components/UserAccountForm.vue";
import { usersApi, type CreateUser, type UpdateUser, type UserAccount } from "@/api/users";
import { employeesApi, type Employee } from "@/api/employees";
import { HttpError } from "@/api/http";

const accounts = ref<UserAccount[]>([]);
const employees = ref<Employee[]>([]);
const loading = ref(false);
const loadError = ref("");
const employeeWarning = ref("");
const busy = ref(false);
const formError = ref("");
const notice = ref("");
const search = ref("");
const status = ref("all");
const dialog = ref<HTMLDialogElement>();
const mode = ref<"create" | "edit" | "view" | "delete">("create");
const selected = ref<UserAccount | null>(null);
const detailLoading = ref(false);
const detailReady = ref(false);
const formKey = ref(0);
const controller = new AbortController();
let detailController: AbortController | undefined;
const employeeMap = computed(
  () => new Map(employees.value.map((employee) => [employee.id, employee])),
);
const linkedEmployeeIds = computed(() => accounts.value.map((account) => account.employeeId));
const activeCount = computed(() => accounts.value.filter((account) => account.active).length);
const filtered = computed(() => {
  const query = search.value.trim().toLowerCase();
  return accounts.value
    .filter((account) => {
      const employee = employeeMap.value.get(account.employeeId);
      return (
        (status.value === "all" || account.active === (status.value === "active")) &&
        `${account.username} ${employee?.fullName ?? ""} ${employee?.employeeCode ?? ""} ${account.employeeId}`
          .toLowerCase()
          .includes(query)
      );
    })
    .sort((a, b) => a.username.localeCompare(b.username));
});
const dialogTitle = computed(
  () =>
    ({
      create: "Create user account",
      edit: "Edit user account",
      view: "Account details",
      delete: "Delete user account?",
    })[mode.value],
);
function errorMessage(failure: unknown) {
  if (failure instanceof HttpError) {
    if (failure.status === 409 && failure.message.startsWith("Request failed"))
      return "This username or employee already has an account.";
    if (failure.status === 404 && failure.message.startsWith("Request failed"))
      return "This account or employee is no longer available. Refresh the directory and try again.";
    if (failure.status === 400 && failure.message.startsWith("Request failed"))
      return "Please check the employee, username, and password and try again.";
  }
  return failure instanceof Error ? failure.message : "Something went wrong. Please try again.";
}
async function load() {
  if (loading.value) return;
  loading.value = true;
  loadError.value = "";
  employeeWarning.value = "";
  const [usersResult, employeesResult] = await Promise.allSettled([
    usersApi.list(controller.signal),
    employeesApi.list(controller.signal),
  ]);
  if (controller.signal.aborted) return;
  if (usersResult.status === "fulfilled") accounts.value = usersResult.value;
  else loadError.value = errorMessage(usersResult.reason);
  if (employeesResult.status === "fulfilled") employees.value = employeesResult.value;
  else
    employeeWarning.value =
      "Employee names could not be loaded. Linked employee IDs are shown instead.";
  loading.value = false;
}
async function open(nextMode: typeof mode.value, account?: UserAccount) {
  detailController?.abort();
  mode.value = nextMode;
  selected.value = account ?? null;
  formError.value = "";
  notice.value = "";
  detailReady.value = false;
  detailLoading.value = !!account && nextMode !== "delete";
  formKey.value++;
  await nextTick();
  dialog.value?.showModal();
  if (!account || nextMode === "delete") return;
  const request = new AbortController();
  detailController = request;
  try {
    const latest = await usersApi.get(account.id, request.signal);
    request.signal.throwIfAborted();
    selected.value = latest;
    detailReady.value = true;
    const index = accounts.value.findIndex((item) => item.id === latest.id);
    if (index >= 0) accounts.value[index] = latest;
  } catch (failure) {
    if (!request.signal.aborted) formError.value = errorMessage(failure);
  } finally {
    if (detailController === request) detailLoading.value = false;
  }
}
function close() {
  if (busy.value) return;
  detailController?.abort();
  detailLoading.value = false;
  dialog.value?.close();
}
function upsert(account: UserAccount) {
  const index = accounts.value.findIndex((item) => item.id === account.id);
  if (index < 0) accounts.value.push(account);
  else accounts.value[index] = account;
}
async function create(data: CreateUser) {
  if (busy.value) return;
  busy.value = true;
  formError.value = "";
  try {
    upsert(await usersApi.create(data));
    notice.value = "User account created successfully.";
    dialog.value?.close();
  } catch (failure) {
    formError.value = errorMessage(failure);
  } finally {
    busy.value = false;
  }
}
async function update(data: UpdateUser) {
  if (busy.value || !selected.value) return;
  busy.value = true;
  formError.value = "";
  try {
    upsert(await usersApi.update(selected.value.id, data));
    notice.value = "User account updated successfully.";
    dialog.value?.close();
  } catch (failure) {
    formError.value = errorMessage(failure);
  } finally {
    busy.value = false;
  }
}
async function remove() {
  if (busy.value || !selected.value) return;
  busy.value = true;
  formError.value = "";
  try {
    await usersApi.delete(selected.value.id);
    accounts.value = accounts.value.filter((account) => account.id !== selected.value!.id);
    notice.value = "User account deleted successfully.";
    dialog.value?.close();
  } catch (failure) {
    formError.value = errorMessage(failure);
  } finally {
    busy.value = false;
  }
}
onMounted(load);
onBeforeUnmount(() => {
  controller.abort();
  detailController?.abort();
});
</script>

<template>
  <section class="users-page">
    <div class="page-heading">
      <div>
        <p class="eyebrow">WORKSPACE ACCESS</p>
        <h1>Users</h1>
        <p class="subtitle">Manage employee accounts and access to your workspace.</p>
      </div>
      <button
        class="primary"
        type="button"
        :disabled="loading || !!loadError"
        @click="open('create')"
      >
        <span aria-hidden="true">＋</span> Create account
      </button>
    </div>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <div class="stats" aria-label="Account summary">
      <div>
        <span>Total accounts</span
        ><strong>{{ loading || loadError ? "—" : accounts.length }}</strong>
      </div>
      <div>
        <span><i class="dot active-dot"></i> Active</span
        ><strong>{{ loading || loadError ? "—" : activeCount }}</strong>
      </div>
      <div>
        <span><i class="dot inactive-dot"></i> Inactive</span
        ><strong>{{ loading || loadError ? "—" : accounts.length - activeCount }}</strong>
      </div>
    </div>
    <div class="directory">
      <div class="directory-heading">
        <div>
          <h2>User directory</h2>
          <p>Employee accounts, all in one place.</p>
        </div>
        <button class="secondary" type="button" :disabled="loading" @click="load">
          {{ loading ? "Refreshing…" : "↻ Refresh" }}
        </button>
      </div>
      <div class="filters">
        <label class="search"
          ><span class="sr-only">Search users</span
          ><svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10" cy="10" r="6" />
            <path d="m15 15 5 5" /></svg
          ><input
            v-model="search"
            type="search"
            placeholder="Search username, employee name or code…" /></label
        ><label class="status-filter"
          ><span>Status</span
          ><select v-model="status">
            <option value="all">All accounts</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select></label
        >
      </div>
      <p v-if="employeeWarning && !loadError" class="warning" role="status">
        {{ employeeWarning }}
      </p>
      <div v-if="loading" class="empty" role="status">
        <h3>Loading your accounts</h3>
        <p>Getting the latest user details.</p>
      </div>
      <div v-else-if="loadError" class="empty" role="alert">
        <h3>Unable to load users</h3>
        <p>{{ loadError }}</p>
        <button class="secondary" type="button" @click="load">Try again</button>
      </div>
      <template v-else-if="filtered.length"
        ><div class="table-wrap">
          <table>
            <caption class="sr-only">
              User accounts
            </caption>
            <thead>
              <tr>
                <th scope="col">Username</th>
                <th scope="col">Linked employee</th>
                <th scope="col">Status</th>
                <th scope="col" class="actions-heading">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="account in filtered" :key="account.id">
                <td>
                  <div class="person">
                    <span class="avatar" aria-hidden="true">{{
                      account.username.slice(0, 2).toUpperCase()
                    }}</span
                    ><button class="name-button" type="button" @click="open('view', account)">
                      {{ account.username }}
                    </button>
                  </div>
                </td>
                <td>
                  <span>{{
                    employeeMap.get(account.employeeId)?.fullName ??
                    `Employee #${account.employeeId}`
                  }}</span
                  ><small class="employee-code">{{
                    employeeMap.get(account.employeeId)?.employeeCode ?? `ID: ${account.employeeId}`
                  }}</small>
                </td>
                <td>
                  <span class="badge" :class="{ inactive: !account.active }"
                    ><i class="dot"></i>{{ account.active ? "Active" : "Inactive" }}</span
                  >
                </td>
                <td>
                  <div class="row-actions">
                    <button
                      class="text-button"
                      type="button"
                      :aria-label="`Edit ${account.username}`"
                      @click="open('edit', account)"
                    >
                      Edit</button
                    ><button
                      class="text-button danger-text"
                      type="button"
                      :aria-label="`Delete ${account.username}`"
                      @click="open('delete', account)"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="table-footer">
          Showing {{ filtered.length }} of {{ accounts.length }} accounts
        </p></template
      >
      <div v-else class="empty">
        <span class="empty-icon" aria-hidden="true">♧</span>
        <h3>{{ accounts.length ? "No matching accounts" : "Connect your team" }}</h3>
        <p>
          {{
            accounts.length
              ? "Try another username, employee, or status filter."
              : "Create an account to give an employee access to their workspace."
          }}
        </p>
        <button
          v-if="accounts.length"
          class="secondary"
          type="button"
          @click="
            search = '';
            status = 'all';
          "
        >
          Clear filters</button
        ><button v-else class="primary" type="button" @click="open('create')">
          Create account
        </button>
      </div>
    </div>
    <dialog ref="dialog" aria-labelledby="user-dialog-title" @cancel.prevent="close">
      <div class="dialog-heading">
        <div>
          <p class="eyebrow">WORKSPACE ACCESS</p>
          <h2 id="user-dialog-title">{{ dialogTitle }}</h2>
        </div>
        <button
          class="close-button"
          type="button"
          aria-label="Close dialog"
          :disabled="busy"
          @click="close"
        >
          ×
        </button>
      </div>
      <p v-if="detailLoading" class="dialog-loading" role="status">Loading account details…</p>
      <UserAccountForm
        v-else-if="mode === 'create' || (mode === 'edit' && detailReady)"
        :key="formKey"
        :account="mode === 'edit' ? selected! : undefined"
        :busy="busy"
        :error="formError"
        :linked-employee-ids="linkedEmployeeIds"
        @create="create"
        @update="update"
        @cancel="close"
      />
      <template v-else
        ><p v-if="formError" class="error" role="alert">{{ formError }}</p>
        <template v-if="mode === 'delete'"
          ><p class="delete-description">
            Delete the account <strong>{{ selected?.username }}</strong
            >? It will be removed from the user directory. This action cannot be undone from this
            workspace.
          </p>
          <p class="field-hint">Deleting the account does not delete the linked employee record.</p>
          <div class="dialog-actions">
            <button class="secondary" type="button" :disabled="busy" @click="close">Cancel</button
            ><button class="danger" type="button" :disabled="busy" @click="remove">
              {{ busy ? "Deleting…" : "Delete account" }}
            </button>
          </div></template
        ><template v-else-if="mode === 'view' && detailReady"
          ><dl class="details">
            <div>
              <dt>Username</dt>
              <dd>{{ selected?.username }}</dd>
            </div>
            <div>
              <dt>Linked employee</dt>
              <dd>
                {{
                  employeeMap.get(selected!.employeeId)?.fullName ??
                  `Employee #${selected?.employeeId}`
                }}
              </dd>
            </div>
            <div>
              <dt>Employee code</dt>
              <dd>{{ employeeMap.get(selected!.employeeId)?.employeeCode ?? "—" }}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <span class="badge" :class="{ inactive: !selected?.active }">{{
                  selected?.active ? "Active" : "Inactive"
                }}</span>
              </dd>
            </div>
          </dl>
          <div class="dialog-actions">
            <button class="secondary" type="button" @click="close">Close</button
            ><button class="primary" type="button" @click="open('edit', selected!)">
              Edit account
            </button>
          </div></template
        >
        <div v-else class="dialog-actions">
          <button class="secondary" type="button" @click="close">Close</button>
        </div></template
      >
    </dialog>
  </section>
</template>

<style scoped>
.eyebrow {
  color: #688573;
  font-size: 10px;
  letter-spacing: 2px;
  font-weight: 700;
  margin: 0 0 9px;
}
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
}
h1 {
  font-size: 32px;
  line-height: 1.2;
  letter-spacing: -1px;
  margin: 0 0 10px;
  font-weight: 650;
}
.subtitle {
  color: #819086;
  font-size: 13px;
  margin: 0;
}
button {
  cursor: pointer;
  transition: background 0.15s;
}
button:disabled {
  opacity: 0.6;
  cursor: wait;
}
.primary,
.secondary,
.danger {
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid transparent;
  white-space: nowrap;
}
.primary {
  background: #174e3e;
  color: white;
}
.primary:hover {
  background: #103d30;
}
.primary > span {
  font-size: 16px;
  margin-right: 5px;
}
.secondary {
  background: white;
  border-color: #dce5df;
  color: #4d695a;
}
.secondary:hover {
  background: #f3f7f0;
}
.danger {
  background: #ac3b35;
  color: white;
}
.danger:hover {
  background: #902d28;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
  margin-bottom: 26px;
}
.stats > div {
  border: 1px solid #e1e9e2;
  background: white;
  border-radius: 12px;
  padding: 20px 24px;
}
.stats span {
  color: #7b8d80;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 7px;
}
.stats strong {
  display: block;
  font-size: 28px;
  font-weight: 600;
  color: #234333;
  margin-top: 6px;
}
.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.active-dot {
  color: #6a995d;
}
.inactive-dot {
  color: #a4aca5;
}
.directory {
  border: 1px solid #e1e8e2;
  border-radius: 14px;
  background: white;
  overflow: hidden;
}
.directory-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px;
  gap: 16px;
}
h2 {
  font-size: 17px;
  font-weight: 600;
  margin: 0;
  letter-spacing: -0.3px;
}
.directory-heading p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #8a978d;
}
.filters {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 24px 22px;
}
.search {
  position: relative;
  flex: 1;
  max-width: 420px;
}
.search svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: #8c9c90;
  stroke-width: 1.5;
  position: absolute;
  top: 12px;
  left: 12px;
}
.search input {
  padding-left: 38px;
}
.status-filter {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
  color: #839084;
  font-size: 12px;
}
input:not([type="checkbox"]),
select {
  border: 1px solid #dfe6e0;
  border-radius: 7px;
  height: 42px;
  background: white;
  color: #284033;
  font-size: 12px;
  padding: 0 12px;
}
input:not([type="checkbox"]) {
  width: 100%;
}
input::placeholder {
  color: #9ba69e;
}
select {
  font: inherit;
}
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 3px solid #94b98b;
  outline-offset: 3px;
}
.table-wrap {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}
th {
  font-size: 10px;
  font-weight: 600;
  color: #87958a;
  background: #f8faf7;
  text-transform: uppercase;
  letter-spacing: 1px;
  padding: 13px 24px;
  border-block: 1px solid #edf1ed;
}
td {
  padding: 17px 24px;
  border-bottom: 1px solid #f0f3ef;
}
tbody tr:hover {
  background: #fbfcfa;
}
.person {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 160px;
}
.avatar {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  background: #edf3e5;
  color: #69845c;
  border-radius: 10px;
  height: 36px;
  width: 36px;
  font-size: 11px;
  font-weight: 600;
}
.name-button {
  border: 0;
  background: transparent;
  padding: 0;
  text-align: left;
  color: #2d4939;
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.name-button:hover {
  text-decoration: underline;
}
.code {
  color: #7f8f83;
  font-size: 12px;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #5d8650;
  background: #edf5e7;
  border-radius: 20px;
  padding: 4px 10px;
  font-size: 10px;
}
.badge.inactive {
  color: #8a938b;
  background: #f0f2ef;
}
.actions-heading {
  text-align: right;
}
.row-actions {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
}
.text-button {
  border: 0;
  background: transparent;
  color: #53795e;
  font-size: 11px;
  padding: 5px;
}
.danger-text {
  color: #ad726c;
}
.text-button:hover {
  text-decoration: underline;
}
.table-footer {
  color: #96a094;
  padding: 16px 24px;
  font-size: 11px;
  margin: 0;
}
.empty {
  padding: 56px 24px;
  text-align: center;
  border-top: 1px solid #eef2ed;
}
.empty-icon {
  display: inline-grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border-radius: 15px;
  background: #f0f5ea;
  color: #83a26d;
  font-size: 28px;
}
h3 {
  font-size: 16px;
  margin: 18px 0 8px;
  font-weight: 600;
}
.empty p {
  font-size: 12px;
  color: #87958a;
  margin-bottom: 22px;
}
.notice,
.error {
  padding: 12px 16px;
  border-radius: 8px;
  font-size: 12px;
}
.notice {
  background: #eaf3e4;
  color: #47713f;
  margin: 0 0 20px;
}
.error {
  background: #fff1ee;
  color: #9d4941;
  margin: 18px 0;
}
dialog {
  border: 1px solid #e1e8df;
  border-radius: 18px;
  padding: 28px;
  width: min(480px, calc(100vw - 32px));
  max-height: calc(100dvh - 48px);
  overflow-y: auto;
  color: #284033;
  box-shadow: 0 24px 100px #14332130;
}
dialog::backdrop {
  background: #132b2366;
  backdrop-filter: blur(3px);
}
.dialog-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
  gap: 20px;
}
.dialog-heading h2 {
  font-size: 22px;
}
.close-button {
  border: 0;
  background: #f4f7f1;
  border-radius: 8px;
  width: 32px;
  height: 32px;
  color: #7c8f7e;
  font-size: 22px;
}
fieldset {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}
form label:not(.checkbox-label) {
  display: block;
  font-size: 12px;
  font-weight: 600;
  margin: 20px 0 8px;
}
.field-hint {
  color: #93a08f;
  font-size: 10px;
  margin: 6px 0 0;
}
.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 22px 0;
  font-size: 12px;
}
input[type="checkbox"] {
  accent-color: #174e3e;
  width: 16px;
  height: 16px;
}
.create-hint {
  margin-top: 20px;
}
.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 28px;
  padding-top: 20px;
  border-top: 1px solid #edf1e9;
}
.delete-description {
  font-size: 13px;
  line-height: 1.8;
  color: #7e8a7d;
  overflow-wrap: anywhere;
}
.dialog-loading {
  color: #7c8e7d;
  font-size: 13px;
}
.details {
  margin: 0;
}
.details > div {
  margin-bottom: 18px;
}
dt {
  font-size: 11px;
  color: #899785;
}
dd {
  margin: 4px 0 0;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 760px) {
  .page-heading {
    align-items: flex-start;
    flex-wrap: wrap;
  }
  .stats {
    gap: 8px;
  }
  .stats > div {
    padding: 14px 12px;
  }
  .stats span {
    font-size: 10px;
  }
  .stats strong {
    font-size: 24px;
  }
  .directory-heading {
    padding: 20px 16px;
  }
  .filters {
    padding: 0 16px 18px;
    flex-wrap: wrap;
  }
  .search {
    flex-basis: 100%;
    max-width: none;
  }
  .status-filter {
    margin-left: 0;
  }
  .directory-heading p {
    font-size: 11px;
  }
  th,
  td {
    padding-inline: 16px;
  }
  dialog {
    padding: 22px;
  }
}
@media (prefers-reduced-motion: reduce) {
  button {
    transition: none;
  }
}

.employee-code {
  display: block;
  color: #94a08f;
  font-size: 10px;
  margin-top: 3px;
}
.warning {
  margin: 0 24px 18px;
  padding: 10px 12px;
  background: #fff8e9;
  color: #927c48;
  font-size: 11px;
  border-radius: 7px;
}
</style>
