import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import BreadcrumbComp from 'src/layouts/full/shared/breadcrumb/BreadcrumbComp';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'src/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from 'src/components/ui/alert';
import { Button } from 'src/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from 'src/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Calendar } from 'src/components/ui/calendar';
import { Input } from 'src/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'src/components/ui/select';
import { useUnpaidServices } from 'src/hooks/useStatistics';
import type {
    UnpaidServicesFilters,
    UnpaidServicesPatientClass,
    UnpaidServicesVisit,
} from 'src/services/statistics.service';
import { statisticsFiltersSchema, type StatisticsFiltersFormData } from 'src/validations/statistics.schema';
import { AlertCircle, Calendar as CalendarIcon, Loader2, Phone } from 'lucide-react';
import { cn } from 'src/lib/utils';
import { Badge } from 'src/components/ui/badge';

const PAGE_SIZE_OPTIONS = [10, 20, 50];
const MAX_RANGE_DAYS = 31;

const today = () => format(new Date(), 'yyyy-MM-dd');

const unpaidServicesFiltersSchema = statisticsFiltersSchema.refine(
    (data) =>
        new Date(data.toDate).getTime() - new Date(data.fromDate).getTime() <=
        MAX_RANGE_DAYS * 24 * 60 * 60 * 1000,
    { message: `Date range must not exceed ${MAX_RANGE_DAYS} days`, path: ['toDate'] },
);

const money = (value: number) =>
    value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// visitDate is the hospital's local time stored without a zone, so read it as UTC to keep the wall-clock value
const visitDay = (iso: string) => iso.slice(0, 10).replace(/-/g, '/');

const filterVisits = (data: UnpaidServicesVisit[], searchTerm: string) => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return data;
    return data.filter(
        (v) =>
            (v.patientName ?? '').toLowerCase().includes(term) ||
            String(v.fileNo).includes(term) ||
            String(v.visitNo).includes(term) ||
            (v.phone ?? '').includes(term),
    );
};

const UnpaidServices = () => {
    const { t, i18n } = useTranslation();
    const isArabic = i18n.language?.startsWith('ar');
    const [fromDateOpen, setFromDateOpen] = useState(false);
    const [toDateOpen, setToDateOpen] = useState(false);
    const [patientClass, setPatientClass] = useState<UnpaidServicesPatientClass>('all');
    const [filters, setFilters] = useState<UnpaidServicesFilters>(() => ({
        fromDate: today(),
        toDate: today(),
        patientClass: 'all',
    }));
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);

    const {
        control,
        handleSubmit,
        formState: { errors },
    } = useForm<StatisticsFiltersFormData>({
        resolver: zodResolver(unpaidServicesFiltersSchema),
        defaultValues: { fromDate: today(), toDate: today() },
    });

    const { data = [], isLoading, isFetching, error } = useUnpaidServices(filters);

    const filtered = useMemo(() => filterVisits(data, search), [data, search]);
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

    const summary = useMemo(
        () => ({
            visits: filtered.length,
            services: filtered.reduce((sum, v) => sum + v.unpaidServices.length, 0),
            unpaidTotal: filtered.reduce((sum, v) => sum + v.unpaidAmount, 0),
        }),
        [filtered],
    );

    useEffect(() => setPage(1), [search, pageSize, filters]);
    useEffect(() => {
        if (page > totalPages) setPage(totalPages);
    }, [page, totalPages]);

    const onSubmit = (form: StatisticsFiltersFormData) => {
        setFilters({ fromDate: form.fromDate, toDate: form.toDate, patientClass });
    };

    const BCrumb = [
        { to: '/', title: t('common.home') },
        { to: '/statistics/holy-capital-hospital', title: t('common.statistics') },
        { title: t('sidebar.unpaidServices') },
    ];

    const renderDatePicker = (
        name: 'fromDate' | 'toDate',
        open: boolean,
        setOpen: (open: boolean) => void,
    ) => (
        <Field data-invalid={!!errors[name]}>
            <FieldLabel htmlFor={name}>{t(`statistics.${name}`)}</FieldLabel>
            <Controller
                name={name}
                control={control}
                render={({ field }) => (
                    <Popover open={open} onOpenChange={setOpen}>
                        <PopoverTrigger asChild>
                            <Button
                                variant="outline"
                                className={cn(
                                    'w-full justify-start text-left font-normal border border-input shadow-sm',
                                    !field.value && 'text-muted-foreground',
                                )}
                                type="button"
                            >
                                <CalendarIcon className="ltr:mr-2 rtl:ml-2 h-4 w-4" />
                                {field.value ? format(new Date(field.value), 'MMM dd, yyyy') : t(`statistics.${name}`)}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                                mode="single"
                                selected={field.value ? new Date(field.value) : undefined}
                                onSelect={(date) => {
                                    field.onChange(date ? format(date, 'yyyy-MM-dd') : '');
                                    setOpen(false);
                                }}
                                initialFocus
                            />
                        </PopoverContent>
                    </Popover>
                )}
            />
            {errors[name] && <FieldError errors={[{ message: errors[name]?.message }]} />}
        </Field>
    );

    const loading = isLoading || isFetching;

    return (
        <>
            <BreadcrumbComp title={t('unpaidServices.title')} items={BCrumb} />

            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <CalendarIcon className="h-5 w-5" />
                            {t('statistics.dateRangeFilter')}
                        </CardTitle>
                        <CardDescription>{t('unpaidServices.description')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit(onSubmit)}>
                            <FieldGroup>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                                    {renderDatePicker('fromDate', fromDateOpen, setFromDateOpen)}
                                    {renderDatePicker('toDate', toDateOpen, setToDateOpen)}

                                    <Field>
                                        <FieldLabel>{t('unpaidServices.patientClass')}</FieldLabel>
                                        <Select
                                            value={patientClass}
                                            onValueChange={(v) => setPatientClass(v as UnpaidServicesPatientClass)}
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">{t('unpaidServices.classAll')}</SelectItem>
                                                <SelectItem value="cash">{t('unpaidServices.classCash')}</SelectItem>
                                                <SelectItem value="credit">{t('unpaidServices.classCredit')}</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </Field>

                                    <Button type="submit" disabled={loading} className="w-full md:w-auto">
                                        {loading ? (
                                            <>
                                                <Loader2 className="ltr:mr-2 rtl:ml-2 h-4 w-4 animate-spin" />
                                                {t('common.loading')}
                                            </>
                                        ) : (
                                            t('statistics.fetchStatistics')
                                        )}
                                    </Button>
                                </div>
                                <p className="text-xs text-muted-foreground">{t('unpaidServices.rangeHint')}</p>
                            </FieldGroup>
                        </form>
                    </CardContent>
                </Card>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                        { label: t('unpaidServices.visitsCount'), value: summary.visits.toLocaleString() },
                        { label: t('unpaidServices.servicesCount'), value: summary.services.toLocaleString() },
                        { label: t('unpaidServices.unpaidTotal'), value: money(summary.unpaidTotal) },
                    ].map((item) => (
                        <Card key={item.label}>
                            <CardContent className="pt-6">
                                <div className="text-sm text-muted-foreground">{item.label}</div>
                                <div className="text-2xl font-semibold tabular-nums mt-1">{item.value}</div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>{t('unpaidServices.title')}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <Input
                            placeholder={t('unpaidServices.search')}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="max-w-md"
                        />

                        {Boolean(error) && (
                            <Alert variant="destructive">
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>{t('common.error')}</AlertTitle>
                                <AlertDescription>
                                    {error instanceof Error ? error.message : t('statistics.errorDescription')}
                                </AlertDescription>
                            </Alert>
                        )}

                        {isLoading && (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                <span className="mx-2 text-muted-foreground">{t('statistics.loadingStats')}</span>
                            </div>
                        )}

                        {!isLoading && !error && filtered.length === 0 && (
                            <Alert variant="info">
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>{t('statistics.noDataTitle')}</AlertTitle>
                                <AlertDescription>
                                    {data.length === 0 ? t('unpaidServices.noData') : t('unpaidServices.noResults')}
                                </AlertDescription>
                            </Alert>
                        )}

                        {!isLoading && !error && filtered.length > 0 && (
                            <>
                                <div className="overflow-x-auto border rounded-md border-ld">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-12">{t('unpaidServices.serial')}</TableHead>
                                                <TableHead>{t('unpaidServices.visitNo')}</TableHead>
                                                <TableHead>{t('unpaidServices.visitDate')}</TableHead>
                                                <TableHead className="min-w-[160px]">{t('unpaidServices.doctor')}</TableHead>
                                                <TableHead>{t('unpaidServices.fileNo')}</TableHead>
                                                <TableHead className="min-w-[200px]">{t('unpaidServices.patientName')}</TableHead>
                                                <TableHead>{t('unpaidServices.phone')}</TableHead>
                                                <TableHead className="text-end">{t('unpaidServices.visitTotal')}</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {paginated.map((visit, index) => (
                                                <Fragment key={visit.visitNo}>
                                                    <TableRow className="border-b-0 bg-muted/40 hover:bg-muted/40">
                                                        <TableCell className="font-medium">
                                                            {(page - 1) * pageSize + index + 1}
                                                        </TableCell>
                                                        <TableCell className="tabular-nums">{visit.visitNo}</TableCell>
                                                        <TableCell className="tabular-nums">{visitDay(visit.visitDate)}</TableCell>
                                                        <TableCell className="whitespace-normal">
                                                            {(isArabic ? visit.doctorAname : visit.doctorEname) ||
                                                                visit.doctorAname ||
                                                                visit.doctorEname ||
                                                                '—'}
                                                        </TableCell>
                                                        <TableCell className="tabular-nums">{visit.fileNo}</TableCell>
                                                        <TableCell className="whitespace-normal font-medium">
                                                            {visit.patientName || '—'}
                                                        </TableCell>
                                                        <TableCell>
                                                            {visit.phone?.trim() ? (
                                                                <a
                                                                    href={`tel:${visit.phone.trim()}`}
                                                                    dir="ltr"
                                                                    className="inline-flex items-center gap-1 text-primary hover:underline tabular-nums"
                                                                >
                                                                    <Phone className="h-3.5 w-3.5" />
                                                                    {visit.phone.trim()}
                                                                </a>
                                                            ) : (
                                                                '—'
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="text-end tabular-nums font-semibold text-error">{money(visit.unpaidAmount)}</TableCell>
                                                    </TableRow>
                                                    <TableRow className="hover:bg-transparent">
                                                        <TableCell />
                                                        <TableCell colSpan={7} className="pt-1 pb-3">
                                                            <div className="text-xs text-muted-foreground mb-1">
                                                                {t('unpaidServices.unpaidServicesLabel')}
                                                            </div>
                                                            <ul className="space-y-1 text-sm">
                                                                {visit.unpaidServices.map((service, sIndex) => (
                                                                    <li
                                                                        key={`${visit.visitNo}-${service.code}-${sIndex}`}
                                                                        className="grid grid-cols-[4rem_10rem_1fr_6rem] gap-3 items-baseline"
                                                                    >
                                                                        <span className="tabular-nums text-muted-foreground">
                                                                            {service.code}
                                                                        </span>
                                                                        <span className="text-muted-foreground">
                                                                            {(isArabic ? service.groupAr : service.groupEn) ??
                                                                                service.groupAr ??
                                                                                ''}
                                                                        </span>
                                                                        <span dir="auto">
                                                                            {service.name}
                                                                            {service.refunded && (
                                                                                <Badge
                                                                                    variant="destructive"
                                                                                    className="ms-2 align-middle"
                                                                                    title={t('unpaidServices.refundedHint')}
                                                                                >
                                                                                    {t('unpaidServices.refunded')}
                                                                                </Badge>
                                                                            )}
                                                                        </span>
                                                                        <span className="text-end tabular-nums">{money(service.cost)}</span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </TableCell>
                                                    </TableRow>
                                                </Fragment>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <div className="flex gap-2">
                                        <Button
                                            variant="secondary"
                                            onClick={() => setPage(Math.max(1, page - 1))}
                                            disabled={page === 1}
                                        >
                                            {t('statistics.previous')}
                                        </Button>
                                        <Button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>
                                            {t('statistics.next')}
                                        </Button>
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                        {t('statistics.pageOf', { current: page, total: totalPages })}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm text-muted-foreground">{t('statistics.rowsPerPage')}</span>
                                        <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                                            <SelectTrigger className="w-20!">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {PAGE_SIZE_OPTIONS.map((size) => (
                                                    <SelectItem key={size} value={String(size)}>
                                                        {size}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
};

export default UnpaidServices;
