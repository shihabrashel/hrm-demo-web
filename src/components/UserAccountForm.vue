<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { employeesApi, type Employee } from "@/api/employees";
import { useUserIdentity } from "@/composables/useUserIdentity";
import {
  validateUserPassword,
  type CreateUser,
  type UpdateUser,
  type UserAccount,
} from "@/api/users";

const props = defineProps<{
  account?: UserAccount;
  busy: boolean;
  error: string;
  linkedEmployeeIds?: number[];
}>();
const emit = defineEmits<{ create: [data: CreateUser]; update: [data: UpdateUser]; cancel: [] }>();
const employees = ref<Employee[]>([]);
const loading = ref(false);
const employeeError = ref("");
const validation = ref("");
const showPassword = ref(false);
const { email, username } = useUserIdentity(props.account?.username);
const form = reactive({
  employeeId: "",
  password: "",
  confirmPassword: "",
  isActive: props.account?.active ?? true,
});
const controller = new AbortController();
const eligible = computed(() =>
  employees.value.filter(
    (employee) => employee.active && !props.linkedEmployeeIds?.includes(employee.id),
  ),
);
async function loadEmployees() {
  loading.value = true;
  employeeError.value = "";
  try {
    employees.value = await employeesApi.list(controller.signal);
  } catch {
    if (!controller.signal.aborted)
      employeeError.value = "Unable to load employees. Please try again.";
  } finally {
    loading.value = false;
  }
}
function submit() {
  if (props.busy || loading.value) return;
  validation.value = validateUserPassword(form.password, !!props.account);
  if (validation.value) return;
  if (form.password !== form.confirmPassword) {
    validation.value = "Passwords do not match.";
    return;
  }
  if (props.account) {
    emit("update", {
      isActive: form.isActive,
      ...(form.password ? { password: form.password } : {}),
    });
  } else {
    const usernameValue = username.value.trim();
    const emailValue = email.value.trim();
    const employeeId = Number(form.employeeId);
    if (!emailValue || emailValue.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(emailValue)) {
      validation.value = "Enter a valid email address of up to 254 characters.";
      return;
    }
    if (!usernameValue || usernameValue.length > 100) {
      validation.value = "Enter a username of up to 100 characters.";
      return;
    }
    if (!eligible.value.some((employee) => employee.id === employeeId)) {
      validation.value = "Select an active employee.";
      return;
    }
    emit("create", { employeeId, email: emailValue, username: usernameValue, password: form.password });
  }
}
onMounted(() => {
  if (!props.account) void loadEmployees();
});
onBeforeUnmount(() => {
  controller.abort();
  form.password = "";
  form.confirmPassword = "";
});
</script>

<template>
  <form @submit.prevent="submit" :aria-busy="busy || loading">
    <p v-if="error || validation" class="error" role="alert">{{ validation || error }}</p>
    <p v-if="employeeError" class="error" role="alert">
      {{ employeeError }} <button type="button" @click="loadEmployees">Try again</button>
    </p>
    <fieldset :disabled="busy">
      <template v-if="!account">
        <label for="user-employee">Employee <span aria-hidden="true">*</span></label>
        <select id="user-employee" v-model="form.employeeId" required :disabled="loading || !!employeeError">
          <option disabled value="">{{ loading ? 'Loading employees…' : 'Select an employee' }}</option>
          <option v-for="employee in eligible" :key="employee.id" :value="String(employee.id)">
            {{ employee.fullName }} · {{ employee.employeeCode }}
          </option>
        </select>
        <p class="hint">{{ !loading && !employeeError && !eligible.length ? 'No eligible employees available. Add or activate an employee first.' : 'Choose an active employee to link to this account.' }}</p>
        <label for="user-email">Email <span aria-hidden="true">*</span></label>
        <input
          id="user-email"
          v-model="email"
          name="email"
          type="email"
          autocomplete="email"
          maxlength="254"
          required
          placeholder="e.g. alex@example.com"
          aria-describedby="user-email-hint"
        />
        <p id="user-email-hint" class="hint">Enter the email address for sign-in verification codes.</p>
        <label for="user-name">Username <span aria-hidden="true">*</span></label>
        <input
          id="user-name"
          v-model="username"
          name="username"
          autocomplete="off"
          maxlength="100"
          required
          placeholder="Automatically filled from email"
          aria-describedby="user-name-hint"
        />
        <p id="user-name-hint" class="hint">Your email is used as the username by default. You can change the username (up to 100 characters).</p>
      </template>
      <div v-else class="account-info">
        <span>Username</span><strong>{{ account.username }}</strong>
        <p>The username and employee link cannot be changed.</p>
      </div>
      <label for="user-password"
        >{{ account ? "New password" : "Password" }}
        <span v-if="!account" aria-hidden="true">*</span></label
      >
      <div class="password-field">
        <input
          id="user-password"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          name="password"
          autocomplete="new-password"
          :required="!account"
          minlength="8"
          maxlength="72"
          :placeholder="
            account ? 'Leave empty to keep current password' : 'Enter a strong password'
          "
          aria-describedby="password-hint"
        /><button
          class="reveal"
          type="button"
          :aria-label="showPassword ? 'Hide password' : 'Show password'"
          :aria-pressed="showPassword"
          @click="showPassword = !showPassword"
        >
          {{ showPassword ? "Hide" : "Show" }}
        </button>
      </div>
      <p id="password-hint" class="hint">At least 8 characters, up to 72 UTF-8 bytes.</p>
      <label for="user-confirm">Confirm {{ account ? "new password" : "password" }}</label
      ><input
        id="user-confirm"
        v-model="form.confirmPassword"
        :type="showPassword ? 'text' : 'password'"
        autocomplete="new-password"
        :required="!account || !!form.password"
        maxlength="72"
        placeholder="Re-enter the password"
      />
      <label v-if="account" class="checkbox"
        ><input v-model="form.isActive" type="checkbox" /> Active account</label
      >
      <div v-else class="role-note">
        <strong>Employee access</strong
        ><span>New accounts are active and receive the EMPLOYEE role.</span>
      </div>
      <div class="form-actions">
        <button class="secondary" type="button" @click="emit('cancel')">Cancel</button
        ><button
          class="primary"
          type="submit"
          :disabled="loading || (!account && (!!employeeError || !eligible.length))"
        >
          {{ busy ? "Saving…" : account ? "Save changes" : "Create account" }}
        </button>
      </div>
    </fieldset>
  </form>
</template>

<style scoped>
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  margin: 18px 0 8px;
  color: #375341;
}
input:not([type="checkbox"]),
select {
  width: 100%;
  height: 44px;
  border: 1px solid #dce5dd;
  background: white;
  border-radius: 8px;
  color: #284333;
  padding: 0 12px;
  font: inherit;
  font-size: 12px;
}
input::placeholder {
  color: #9ba69b;
}
.hint {
  font-size: 10px;
  color: #8e9d8c;
  margin: 6px 0 0;
}
.password-field {
  position: relative;
}
.password-field input {
  padding-right: 62px;
}
.reveal {
  position: absolute;
  right: 7px;
  top: 7px;
  height: 30px;
  border: 0;
  background: white;
  color: #608262;
  padding: 0 8px;
  font-size: 11px;
  cursor: pointer;
}
.checkbox {
  display: flex;
  align-items: center;
  gap: 8px;
}
input[type="checkbox"] {
  accent-color: #174e3e;
  width: 16px;
  height: 16px;
}
.role-note {
  background: #f0f5eb;
  border-radius: 8px;
  padding: 12px 14px;
  margin-top: 22px;
}
.role-note strong,
.role-note span {
  display: block;
}
.role-note strong {
  font-size: 11px;
  color: #587650;
}
.role-note span {
  font-size: 10px;
  color: #84927a;
  margin-top: 3px;
}
.form-actions {
  border-top: 1px solid #edf1e8;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 20px;
  margin-top: 24px;
}
.primary,
.secondary {
  padding: 10px 16px;
  border-radius: 8px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid #dce5df;
}
.primary {
  background: #174e3e;
  color: white;
  border-color: #174e3e;
}
.secondary {
  background: white;
  color: #58745b;
}
button:disabled,
input:disabled,
select:disabled {
  opacity: 0.6;
  cursor: wait;
}
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 3px solid #95b98a;
  outline-offset: 3px;
}
.error {
  background: #fff0ed;
  color: #a04a40;
  padding: 12px;
  font-size: 12px;
  border-radius: 8px;
}
.error button {
  color: inherit;
  background: transparent;
  border: 0;
  text-decoration: underline;
  cursor: pointer;
}
.account-info {
  padding: 14px;
  background: #f7f9f5;
  border-radius: 10px;
}
.account-info span {
  font-size: 10px;
  color: #84927b;
}
.account-info strong {
  display: block;
  font-size: 14px;
  color: #38523a;
  overflow-wrap: anywhere;
}
.account-info p {
  font-size: 10px;
  color: #8c9886;
  margin: 5px 0 0;
}
</style>
