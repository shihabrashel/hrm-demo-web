import { computed, ref } from 'vue'

export function useUserIdentity(initialUsername = '') {
  const email = ref('')
  const customUsername = ref<string | null>(initialUsername || null)
  const username = computed({
    get: () => customUsername.value ?? email.value.trim(),
    set: (value: string) => {
      customUsername.value = value === email.value.trim() ? null : value
    },
  })
  return { email, username }
}
