import { useSearchParams } from 'react-router'

export function useActivityListParams(filterName, values, defaultValue) {
  const [params, setParams] = useSearchParams()
  const requestedPage = Number(params.get('page'))
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const requestedFilter = params.get(filterName)
  const filter = values.includes(requestedFilter) ? requestedFilter : defaultValue
  const setPage = (nextPage) => setParams({ [filterName]: filter, page: nextPage })
  const setFilter = (value) => setParams({ [filterName]: value })
  return { page, filter, setPage, setFilter }
}
