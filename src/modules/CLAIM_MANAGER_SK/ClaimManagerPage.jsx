import FiltersToggle from "../../components/FiltersToggle";
import TableHeaderFilter from "../../components/TableHeaderFilter";

import {
    message, Affix,
    Avatar,
    Button,
    ConfigProvider,
    Dropdown,
    Layout, Modal,
    Pagination, Input, InputNumber, DatePicker,
    Radio,
    Select,
    Spin,
    Tag,
    Tooltip
} from "antd";
import React, { useEffect, useState } from "react";

import './components/style/claimmanager.css';
import {getSavedSkudPageTheme, SKUD_PAGE_THEMES} from '../../Utils/skudPageTheme';
import ClaimManagerCard from "./components/ClaimManagerCard";
import ClaimEditorDrawer from "./components/ClaimEditorDrawer";
import {ClaimManagerSidebar, useClaimColumnFilters, claimStatuses, evalStatuses} from "./components/ClaimManagerSidebar";
import dayjs from "dayjs";
import {CSRF_TOKEN, ROUTE_PREFIX} from "../../CONFIG/config";
import { PROD_AXIOS_INSTANCE } from "../../API/API";
import { CLAIM_ACL_MOCK, CLAIM_BASE_CLAIM_TYPES, CLAIM_DEPARTS, CLAIM_STATES, CLAIM_USERS, CLAIMS_MOCKS } from "./CLAIM_MOCK";
import "../CHARTS/style/patch.css";
import "../USER_MANAGER_2025/USER_MANAGER/style/user_manager_page.css"

import {
    BarChartOutlined, IssuesCloseOutlined, RobotOutlined,
    MinusCircleOutlined,
    AppleOutlined,
    RestOutlined,
    CheckOutlined,
    SafetyCertificateOutlined,
    MedicineBoxOutlined,
    RocketOutlined,
    CarOutlined,
    MoonOutlined,
    SmileOutlined,
    DollarOutlined,
    HeatMapOutlined,
    TruckOutlined,
    BlockOutlined,
    DockerOutlined,
    PlusOutlined,
    PlusCircleOutlined, FilterOutlined, UserOutlined, TeamOutlined
} from "@ant-design/icons";
import {BASE_CLAIM_TYPES, USER_STATE_PLACES} from "../../CONFIG/DEFFORMS";
import {CHART_STATES, USDA} from "../CHARTS/mock/mock";
import StateIconsController from "../CHARTS/components/StateIconsController";
import {Content, Header} from "antd/es/layout/layout";
import Sider from "antd/es/layout/Sider";
import styles from "../CHARTS/style/charts.module.css";
import TransportPriceModal from "./components/TransportPriceModal";


const iconMap = {
    MinusCircleOutlined,
    AppleOutlined,
    RestOutlined,
    CheckOutlined,
    SafetyCertificateOutlined,
    MedicineBoxOutlined,
    RocketOutlined,
    CarOutlined,
    MoonOutlined,
    SmileOutlined,
    DollarOutlined,
    HeatMapOutlined,
    TruckOutlined,
    BlockOutlined,
    DockerOutlined,
    PlusOutlined
  };

const DynamicIcon = ({ iconName, ...props }) => {
    const IconComponent = iconMap[iconName];
    return IconComponent ? <IconComponent {...props} /> : null;
  };
{/* <DynamicIcon iconName={props.data.state_icon} />}); */}




const ClaimManagerPage = (props) => {
    const columnFilters = useClaimColumnFilters();
    const isMainTheme = getSavedSkudPageTheme() === SKUD_PAGE_THEMES.MAIN;
    const ClaimTableHeaderWrapper = isMainTheme ? React.Fragment : Affix;
    const HeaderActions = isMainTheme ? 'div' : React.Fragment;
    const initialClaimId = Number(new URLSearchParams(window.location.search).get('id'));
    const [userData, setUserData] = useState(null);
    const [typeSelect, setTypeSelect] = useState(0);
    const [editorOpened, setEditorOpened] = useState(false);

    const [isOpenFilters, setIsOpenFilters] = useState(!isMainTheme);

    const [formType, setFormType] = useState(null);
    const [filterPack, setFilterPack] = useState({});

    const [baseUserList, setBaseUserList] = useState([]);
    const [userList, setUserList] = useState([]);


    const [departList, setDepartList] = useState([]);
    const [baseApproverList, setBaseApproverList] = useState([]);
    const [stateList, setStateList] = useState([]);
    const [claimList, setClaimList] = useState([]);
    const [baseClaimList, setBaseClaimList] = useState([]);

    const [aclBase, setAclBase] = useState({});

    const [page, setPage] = useState(1);
    const [onPage, setOnPage] = useState(30);
    const [total, setTotal] = useState(1);

    const [baseClaimTypes, setBaseClaimTypes] = useState([]);
    const [claimTypes, setClaimTypes] = useState([]);
    const [claimTypeOptions, setClaimTypeOptions] = useState([]);
    const [reactiveColor, setReactiveColor] = useState('#c3c3c3');

    const [showOnlyCrew, setShowOnlyCrew] = useState(false);
    const [showOnlyMine, setShowOnlyMine] = useState(false);
    const [editorMode, setEditorMode] = useState('create');
    const [editedClaim, setEditedClaim] = useState(null);

    const [upPrice, setUpPrice] = useState(0);
    const [downPrice, setDownPrice] = useState(0);

    const [isOpenTransportPopup, setIsOpenTransportPopup] = useState(false);
    const [claimsLoading, setClaimsLoading] = useState(false);

    const [selectedClaimId, setSelectedClaimId] = useState(0);
    const [routeClaimId, setRouteClaimId] = useState(Number.isFinite(initialClaimId) ? initialClaimId : 0);
    const [routeClaimHandled, setRouteClaimHandled] = useState(false);

    const onShowSizeChange = (current, pageSize) => {
        setOnPage(pageSize);
    };

    useEffect(() => {
      if (page > Math.max(1, Math.ceil(total / onPage))){
        setPage(1);
      }
    }, [total]);

    const handleEditorOpen = (value) => {
        if (value && value.key){
            let key = parseInt(value.key.replace('clt_', ''));
            setEditedClaim(null);
            setEditorMode('create');
            setEditorOpened(true);
            setFormType(key);
            setSelectedClaimId(0);
        }
    }

    const menuProps = {
        items: claimTypes,
        onClick: handleEditorOpen,
      };

    useEffect(()=>{
        setUserData(props.userdata);
    },[props.userdata]);



    useEffect(()=>{
        setAclBase([]);
        get_aclbase();
        get_departlist();
        get_stateList();
        get_userList();
        get_approverList();
        get_claimList([]);
        get_transport_price();
    },[]);



    useEffect(() => {
      let clats = [];
        let clabs = [
            {
                value: 0,
                icon: <StateIconsController IdState={0} height="16px" />,
                title: 'Все заявки',
                label: (
                    <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        <span>Все заявки</span>
                    </div>
                ),
                background: '#c3c3c3',
                creatable: false
            }
        ];
        const MYID = userData?.user?.id;
        if (!MYID) {
            return;
        }

        // Фильтруем кнопки разных типов, чтоыбы не выводить запрещенные пользователю
        for (let i = 0; i < baseClaimTypes.length; i++) {
            const claimType = baseClaimTypes[i];
            const formType  = claimType.id;
            let allowType = [13, 24].includes(Number(formType)) && (userData?.acls ?? []).some((acl) => Number(acl) === 156);
            for (let n = 0; n < baseUserList.length; n++) {
                const userCard = baseUserList[n];
                if (aclBase[userCard.id_company] && aclBase[userCard.id_company][formType] && aclBase[userCard.id_company][formType]?.includes('ANY_CLAIM_CREATE')){
                    // фильтр, если есть привилегия создавать для всех в компании, добавляем в список
                    allowType = true;
                    break;
                } else if (userCard.boss_id === MYID && aclBase[userCard.id_company] && aclBase[userCard.id_company][formType] && aclBase[userCard.id_company][formType]?.includes('TEAM_CLAIM_CREATE')){
                    // Если челик мой подчиненный и у меня есть права добавлять подчиненным
                    allowType = true;
                    break;
                } else if (userCard.id === MYID && aclBase[userCard.id_company] && aclBase[userCard.id_company][formType] && aclBase[userCard.id_company][formType]?.includes('PERS_CLAIM_CREATE')){
                    allowType = true;
                    break;
                }
            }

            let clat = {
                key: `clt_${claimType.id}`,
                value: claimType.id,
                label: claimType.text,
                color: claimType.color,
                icon: <StateIconsController IdState={claimType.id}/>
        }
            ;
            if (allowType && claimType.fillable === 1) {
                clats.push(clat);
            }

            if (claimType.fillable === 1){
                clabs.push({
                        value: claimType.id,
                        icon: <StateIconsController IdState={claimType.id} height="16px" />,
                        title: claimType.title,
                        label: (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span>{claimType.title}</span>
                            </div>
                        ),
                        canCreate: allowType,
                        background: claimType.color,
                })
            };

        }
        setClaimTypes(clats);
        setClaimTypeOptions(clabs);
    }, [baseUserList, baseClaimTypes, aclBase, userData]);


    useEffect(()=>{
        setUserList(baseUserList);
    },[baseUserList]);

    useEffect(()=>{
        setClaimList(baseClaimList);
    },[baseClaimList]);

    const handleFilterChanged = (filter) => {
        console.log(filter)
        const safeFilter = (filter && !Array.isArray(filter)) ? JSON.parse(JSON.stringify(filter)) : {};
        console.log('PAGE', page);
        safeFilter.page = page;
        safeFilter.onPage = onPage;
        safeFilter.type = typeSelect !== 0 ? typeSelect : null;
        setFilterPack(safeFilter);
    }

    useEffect(() => {
      setFilterPack(current => ({...current, page, onPage, type: typeSelect || null}));
    }, [typeSelect, page, onPage]);


    useEffect(() => {
        console.log('FAPAK', filterPack);
        const debounceTimer = setTimeout(() => {
            let pack = JSON.parse(JSON.stringify(filterPack));
            get_claimList(pack);
        }, 800);
        return () => clearTimeout(debounceTimer);
    }, [filterPack, showOnlyCrew, showOnlyMine]);

    // ------------------ FetchWorld ----------------------

    const get_claimList = async (filters) => {
        setClaimsLoading(true);
        try {
            if (showOnlyCrew){
                filters.boss_id = userData?.user.id;
            };
            if (showOnlyMine){
                filters.user_id = userData?.user.id;
            };

            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getclaims`,
                {
                    data: filters,
                    _token: CSRF_TOKEN
                });
            setBaseClaimList(response.data.content);
            setTotal(response.data.total);
            console.log('response data => ', response.data);
        } catch (e) {
            console.log(e)
        } finally {
            setClaimsLoading(false);
        }
    }

    const get_claimById = async (claimId) => {
        if (!claimId) {
            return null;
        }

        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getclaims`,
                {
                    data: {
                        id: claimId,
                        claim_id: claimId,
                    },
                    _token: CSRF_TOKEN
                });
            const content = response?.data?.content;

            if (Array.isArray(content)) {
                return content.find((claim) => Number(claim?.id) === Number(claimId)) ?? content[0] ?? null;
            }

            return content ?? null;
        } catch (e) {
            console.log(e);
            return null;
        }
    }

    const get_aclbase = async () => {
        try {
            
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/aclskud/getMyAcls`,
                {
                    data: [],
                    _token: CSRF_TOKEN
                });
                setAclBase(response.data.content);
                console.log('response data => ', response.data);
        } catch (e) {
            console.log(e)
        }
    }

    const get_userList = async () => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getusers`,
                {
                    data: {
                    
                    },
                    _token: CSRF_TOKEN
                });
                setBaseUserList(response.data.content);
                console.log('response data => ', response.data);
        } catch (e) {
            console.log(e)
        }
    }


    const get_approverList = async () => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getapprovers`,
                {
                    data: {
                    
                    },
                    _token: CSRF_TOKEN
                });
                setBaseApproverList(response.data.content);
                console.log('response data => ', response.data);
        } catch (e) {
            console.log(e)
        }
    }


    const get_stateList = async () => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getstates`,
                {
                    data: {
                    
                    },
                    _token: CSRF_TOKEN
                });
                setBaseClaimTypes(response.data.content);
                console.log('response data => ', response.data);
        } catch (e) {
            console.log(e)
        }
    }

    const get_departlist = async () => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/getdepartments`,
                {
                    data: {
                    
                    },
                    _token: CSRF_TOKEN
                });
                setDepartList(response.data.content);
                console.log('response data => ', response.data);
        } catch (e) {
            console.log(e)
        }
    }


    const set_claimStatus = async () => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/setclaimstatus`,
                {
                    data: {
                    
                    },
                    _token: CSRF_TOKEN
                });
                console.log('response data => ', response.data);
        } catch (e) {
            message.error(Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Не удалось сохранить заявку')
        }
    }


    const create_claim = async (claimObj) => {
        try {
            if (Array.isArray(claimObj)) {
                const responses = await Promise.all(claimObj.map((claim) => PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/createclaim`,
                    {
                        data: claim,
                        _token: CSRF_TOKEN
                    })));
                console.log('response data => ', responses.map((response) => response.data));
            } else {
                let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/createclaim`,
                    {
                        data: claimObj,
                        _token: CSRF_TOKEN
                    });
                console.log('response data => ', response.data);
            }
            get_claimList(filterPack);
        } catch (e) {
            message.error(Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Не удалось сохранить заявку')
            return false;
        }
    }

    const update_claim = async (claimObj) => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/updateclaim`,
                {
                    data: claimObj,
                    _token: CSRF_TOKEN
                });
                console.log('response data => ', response.data);
                get_claimList(filterPack);
        } catch (e) {
            message.error(Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Не удалось сохранить заявку')
        }
    }

    const update_claim_state = async (claimObj) => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/updatestate`,
                {
                    data: claimObj,
                    _token: CSRF_TOKEN
                });
                console.log('response data => ', response.data);
                get_claimList(filterPack);
        } catch (e) {
            message.error(Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Не удалось сохранить заявку')
        }
    }

    const delete_claim = async (claim_id) => {
        try {
            let response = await PROD_AXIOS_INSTANCE.post(`${ROUTE_PREFIX}/timeskud/claims/deleteclaim`,
                {
                    data: {id: claim_id},
                    _token: CSRF_TOKEN
                });
                console.log('response data => ', response.data);
                get_claimList(filterPack);
        } catch (e) {
            message.error(Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Не удалось сохранить заявку')
        }
    }

    const get_transport_price = async () => {
        try {
            let response = await PROD_AXIOS_INSTANCE.get(`${ROUTE_PREFIX}/transport/price`, {});
            if (response.data.content) {
                setUpPrice(response.data.content?.up?.price);
                setDownPrice(response.data.content?.down?.price);
            }
        } catch (e) {
            console.log(e)
        }
    }


    // ------------------ FetchWorld ----------------------

    const selectClaimType = (value) => {
        const nextValue = Number(value);
        const selectedOption = claimTypeOptions.find(op => +op.value === nextValue);
        const nextFilterPack = (filterPack && !Array.isArray(filterPack))
            ? JSON.parse(JSON.stringify(filterPack))
            : {};

        nextFilterPack.page = 1;
        nextFilterPack.onPage = onPage;
        nextFilterPack.type = nextValue !== 0 ? nextValue : null;

        setPage(1);
        setTypeSelect(nextValue);
        setReactiveColor(selectedOption?.background ?? '#c3c3c3');
        setFilterPack(nextFilterPack);
    }

    const updateColumnFilter = (setter, value) => {
        setPage(1);
        setter(value);
    };
    const optionHeading = (label, value, setter, options) => (
        isMainTheme ? <TableHeaderFilter label={label} type="select" value={value}
            options={options.map(option => ({value: option.value ?? 'all', label: option.label, disabled: option.disabled}))}
            onChange={nextValue => updateColumnFilter(setter, nextValue === 'all' ? null : nextValue)} /> : label
    );
    const textHeading = (label, value, setter, placeholder) => (
        isMainTheme ? <TableHeaderFilter label={label} type="text" value={value}
            onChange={event => updateColumnFilter(setter, event.target.value)} placeholder={placeholder} /> : label
    );
    const dateHeading = (label, side) => {
        const interval = columnFilters.filterEventInterval || [];
        const date = interval[side] || null;
        return isMainTheme ? <TableHeaderFilter label={label} type="date" value={date}
            onChange={nextDate => {
                const nextInterval = [...interval];
                nextInterval[side] = nextDate;
                updateColumnFilter(columnFilters.setFilterEventInterval,
                    nextInterval.some(Boolean) ? nextInterval : null);
            }} /> : label;
    };

    const handleSetTypeSelect = (ev, value, canCreate) => {
        if (ev.button === 1 && value !== 0 && canCreate){
            // Средней кнопкой мыши мы открываем редактор
            ev.preventDefault();
            setEditedClaim(null);
            setFormType(value);
            setEditorMode('create');
            setEditorOpened(true);
            setSelectedClaimId(0);
        }
    }

    const handleSaveClaim = async (claim, editmode) => {
        if (editmode === 'create'){
            if (await create_claim(claim) === false) return false;
        } else if (editmode === 'update'){
            console.log('update claim');
            await update_claim(claim);
        } else if (editmode === 'transfer'){
            await update_claim_state({
                id: claim.update.id,
                state: 3,
            });
            await create_claim(claim.create);
        }
        setEditorOpened(false);
        setTimeout(() => {
            setSelectedClaimId(0);
            setEditedClaim(null);
            console.log(999999999);
        }, 555);
    }

    const handleOpenInfo = (id, obj) => {
        // setViewerOpened(true);
        // setOpenedId(id);
        let type = obj.skud_current_state_id;
        setEditedClaim(obj);
        setFormType(type);
        setEditorMode('read');
        setEditorOpened(true);
        setSelectedClaimId(id);
    }

    useEffect(() => {
        const handlePopState = () => {
            const claimId = Number(new URLSearchParams(window.location.search).get('id'));
            setRouteClaimId(Number.isFinite(claimId) ? claimId : 0);
            setRouteClaimHandled(false);
        };

        window.addEventListener('popstate', handlePopState);

        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, []);

    useEffect(() => {
        if (!routeClaimId || routeClaimHandled || claimsLoading) {
            return;
        }

        const claimFromList = baseClaimList.find((claim) => Number(claim?.id) === Number(routeClaimId));

        if (claimFromList) {
            handleOpenInfo(claimFromList.id, claimFromList);
            setRouteClaimHandled(true);
            return;
        }

        let isCancelled = false;

        const openRouteClaim = async () => {
            const claim = await get_claimById(routeClaimId);

            if (isCancelled) {
                return;
            }

            if (claim) {
                handleOpenInfo(claim.id, claim);
            }

            setRouteClaimHandled(true);
        };

        openRouteClaim();

        return () => {
            isCancelled = true;
        };
    }, [routeClaimId, routeClaimHandled, claimsLoading, baseClaimList]);

    const handleEditEvent = (id, obj)=> {
        let type = obj.skud_current_state_id;
        setEditedClaim(obj);
        setFormType(type);
        setEditorMode('update');
        setEditorOpened(true);
        setSelectedClaimId(id);
    }

    const handleApproveEvent = (id, type)=> {
        const obj = {
            id: id,
            state: 1,
        };
        update_claim_state(obj)
        setEditorOpened(false);
        setTimeout(() => {
            setSelectedClaimId(0);
            setEditedClaim(null);
            console.log(888888333333);
        }, 555);
    }

    const handleDeclineEvent = (id, type)=> {
        const obj = {
            id: id,
            state: 2,
        };
        update_claim_state(obj);
        setEditorOpened(false);
        setTimeout(() => {
            setSelectedClaimId(0);
            setEditedClaim(null);
            console.log(555555555555);
        }, 555);
    }

    const handleGetBackEvent = (id)=> {
        // let type = obj.skud_current_state_id;
        // setEditedClaim(obj);
        // setFormType(type);
        // setEditorMode('update');
        setTimeout(() => {
            setSelectedClaimId(0);
            setEditedClaim(null);
            console.log(1111111111111);
        }, 555);
        setEditorOpened(false);
        delete_claim(id);
    }

    const handleCloseEditor = ()=> {
        if (editorOpened){
            setEditorOpened(false);
            setEditorMode('read');
    
            setTimeout(() => {
                console.log(2222222222222222);
                setSelectedClaimId(0);
                setEditedClaim(null);
            }, 555);
        }
    }

    const handleSetPage = (ev) => {
        console.log(ev);
        setPage(ev);
    }

    const canUpdatePrices = () => {
        return userData && userData.user && userData.acls &&
            (userData.user.super || userData.user.is_admin || userData.acls.find(acl => +acl === 151));
    };

    const transportPriceTooltipTitle = (
        <div>
            <div style={{fontWeight: 600}}>Текущая стоимость проезда</div>
            <div>Наземный: {upPrice ?? '-'}</div>
            <div>Подземный: {downPrice ?? '-'}</div>
            {canUpdatePrices() && <div style={{marginTop: '4px', opacity: 0.85}}>Нажмите, чтобы изменить</div>}
        </div>
    );

    return (
        <div className={`mega-layout${isMainTheme ? ' sk-claims-viewport' : ''}`}>
            {/*<div className={'sk-flex-space'}>
                    <div className="sk-flex">
                        <Pagination
                            showSizeChanger
                            onShowSizeChange={onShowSizeChange}
                            defaultCurrent={1}
                            total={total}
                            onChange={handleSetPage}
                            defaultPageSize={30}
                            pageSizeOptions={[30, 60, 100, 200, 300]}
                            locale={{
                                items_per_page: 'на странице',
                                jump_to: 'Перейти',
                                jump_to_confirm: 'OK',
                                page: 'Страница'
                            }}
                        />
                        <span className="sk-antipager-total">Всего найдено: {total}</span>
                    </div>
                    <div className="sk-flex-space">
                        <Button color="default" variant={showOnlyMine ? "solid" : "filled"}
                                onClick={() => {
                                    setShowOnlyCrew(false);
                                    setShowOnlyMine(!showOnlyMine)
                                }}
                        >Мои заявки</Button>
                        <Button color="default" variant={showOnlyCrew ? "solid" : "filled"}
                                onClick={() => {
                                    setShowOnlyCrew(!showOnlyCrew);
                                    setShowOnlyMine(false)
                                }}
                        >Мои сотрудники</Button>
                    </div>
                </div>*/}

            <Layout className={'layout'}>
                <Header className={'header'}>
                    <Affix offsetTop={isMainTheme ? 46 : 0}>
                        <div className="sk-header-container ui-pagebar ui-pagebar--centered">
                            <HeaderActions>
                            <FiltersToggle color={isMainTheme ? 'primary' : 'default'}
                                    variant={isOpenFilters ? 'solid' : 'outlined'}
                                    icon={<FilterOutlined />}
                                    style={isMainTheme ? undefined : {width: '140px'}}
                                    aria-expanded={isOpenFilters}
                                    onClick={() => setIsOpenFilters(!isOpenFilters)}
                            >Фильтры</FiltersToggle>
                            {isMainTheme && <>
                                <Tooltip title="Мои заявки">
                                    <Button aria-label="Мои заявки" aria-pressed={showOnlyMine} icon={<UserOutlined />}
                                        onClick={() => {
                                            setPage(1);
                                            setShowOnlyCrew(false);
                                            setShowOnlyMine(!showOnlyMine);
                                        }} />
                                </Tooltip>
                                {userList?.some(user => +user.boss_id === +userData?.user?.id) && (
                                    <Tooltip title="Мои сотрудники">
                                        <Button aria-label="Мои сотрудники" aria-pressed={showOnlyCrew} icon={<TeamOutlined />}
                                            onClick={() => {
                                                setPage(1);
                                                setShowOnlyMine(false);
                                                setShowOnlyCrew(!showOnlyCrew);
                                            }} />
                                    </Tooltip>
                                )}
                            </>}
                            </HeaderActions>
                            {/*<h1 className={'page-header'}>Менеджер пользовательских заявок</h1>*/}
                            <h1 className={'page-header'}>Список заявок</h1>
                            <HeaderActions>
                                {isMainTheme && (
                                    <Tooltip title={transportPriceTooltipTitle}>
                                        <button type="button" className="sk-claim-fares" aria-disabled={!canUpdatePrices()}
                                            aria-label={`Стоимость проезда: наземный — ${upPrice}, подземный — ${downPrice}`}
                                            onClick={() => canUpdatePrices() && setIsOpenTransportPopup(true)}>
                                            <span>🚎 {upPrice}</span><span>Ⓜ️ {downPrice}</span>
                                        </button>
                                    </Tooltip>
                                )}
                                {claimTypes.length > 0 ? (
                                    <Dropdown
                                        menu={menuProps}
                                        onClick={handleEditorOpen}
                                        style={{ width: '140px' }}
                                    >
                                        <Button
                                            icon={<PlusOutlined/>}
                                            type={'primary'}
                                        >
                                            Создать заявку
                                        </Button>
                                    </Dropdown>
                                ) : isMainTheme ? null : (
                                    <div style={{ width: '140px' }}></div>
                                )}
                            </HeaderActions>
                        </div>
                    </Affix>
                </Header>
                <Layout className="sk-layout-center">
                    <Sider width={isOpenFilters ? (isMainTheme ? 320 : 330) : 0}
                           className={`sider ${isOpenFilters ? '' : 'sider-hidden'} pr15`}
                    >
                        <Affix offsetTop={isMainTheme ? 92 : 54}>
                            <div className="sk-width-container">
                                <div className="sk-usp-filter-col">
                                    {isMainTheme && <h2 className="sk-claims-filter-title">Фильтры заявок</h2>}
                                    <ClaimManagerSidebar
                                        columnFilters={columnFilters}
                                        user_list={baseUserList}
                                        depart_list={departList}
                                        company_list={userData?.companies}
                                        on_change_filter={handleFilterChanged}
                                    />
                                </div>
                            </div>
                        </Affix>
                    </Sider>
                    <Content className="content">
                        {!isMainTheme && <div className="sk-content-table-wrapper-claims">
                            <Affix offsetTop={44}>
                                <div className="sk-claims-toolbar-shell">
                                    <div className="sk-claims-toolbar-row">
                                        <Radio.Group
                                            className="sk-claims-type-radio"
                                            value={typeSelect}
                                        >
                                            {claimTypeOptions.map(opt => (
                                                <Radio.Button
                                                    key={opt.value}
                                                    value={opt.value}
                                                    onClick={() => selectClaimType(opt.value)}
                                                    onMouseDown={(e) => handleSetTypeSelect(e, opt.value, opt.canCreate)}
                                                    style={+typeSelect === +opt.value ? {'--claim-radio-active-color': opt.background} : undefined}
                                                >
                                                    <span className="sk-claims-type-radio-label">
                                                        <StateIconsController IdState={opt.value}/>
                                                        <span>{opt.label}</span>
                                                    </span>
                                                </Radio.Button>
                                            ))}
                                        </Radio.Group>

                                        <Tooltip title={transportPriceTooltipTitle}>
                                            <div
                                                className={`sk_transport_price_wrapper ${isOpenFilters ? 'sk_transport_price_wrapper--filters-open' : 'sk_transport_price_wrapper--filters-closed'}`}
                                                onClick={() => {
                                                    if (canUpdatePrices()) {
                                                        setIsOpenTransportPopup(true);
                                                    }
                                                }}
                                            >
                                                <div className={'sk_transport_price_icon'}>
                                                    <DollarOutlined />
                                                </div>
                                                <p className={'sk_transport_price_header'}>Текущая стоимость проезда</p>
                                                <div className={'sk_transport_price_label_container'}>
                                                    <p className={'sk_transport_price_label'}>Наземный :  <span className={'sk_transport_price'}>{upPrice}</span></p>
                                                    <p className={'sk_transport_price_label'}>Подземный: <span className={'sk_transport_price'}>{downPrice}</span></p>
                                                </div>
                                            </div>
                                        </Tooltip>

                                    </div>
                                    <div className={styles.sk_pagination_wrapper}>
                                        <div className="sk-pagination-container">
                                            <Pagination
                                                defaultCurrent={1}
                                                total={total}
                                                pageSize={30}
                                                pageSizeOptions={[30, 60, 100, 200, 300]}
                                                locale={{
                                                    items_per_page: 'на странице',
                                                    jump_to: 'Перейти',
                                                    jump_to_confirm: 'OK',
                                                    page: 'Страница'
                                                }}
                                                onShowSizeChange={onShowSizeChange}
                                                onChange={handleSetPage}
                                            />

                                            <Tag
                                                style={{
                                                    width: '160px',
                                                    height: '30px',
                                                    lineHeight: '27px',
                                                    textAlign: 'center',
                                                    color: '#868686',
                                                    fontSize: '14px',
                                                    backgroundColor: '#ededed',
                                                    borderColor: '#ededed',
                                                }}
                                            >Всего найдено: {total}</Tag>
                                        </div>
                                        <div className="sk-pagination-container">
                                            <Button color={'default'}
                                                    variant={showOnlyMine ? 'solid' : 'outlined'}
                                                    style={{width: '140px'}}
                                                    onClick={(ev) => {
                                                        setShowOnlyCrew(false);
                                                        setShowOnlyMine(!showOnlyMine);
                                                    }}
                                            >Мои заявки</Button>
                                            {userList && userData && userList.find(user => +user.boss_id === +userData?.user?.id) && (
                                                <Button color={'default'}
                                                        variant={showOnlyCrew ? 'solid' : 'outlined'}
                                                        style={{width: '140px'}}
                                                        onClick={(ev) => {
                                                            setShowOnlyCrew(!showOnlyCrew);
                                                            setShowOnlyMine(false);
                                                        }}
                                                >Мои сотрудники</Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </Affix>
                        </div>}
                        <Spin spinning={claimsLoading} size="large">
                            <div className="sk-usp-content-col">
                                <div className={`sk-arche-stack${isMainTheme ? ' sk-claims-table-main' : ''}`}>
                                    <ClaimTableHeaderWrapper {...(isMainTheme ? {} : {offsetTop: 165})}>
                                        <div className="sk-clamen-headerrow">
                                            <div className={'sk-clamen-card'}>
                                                <div>
                                                    <div>
                                                        {isMainTheme ? <TableHeaderFilter label="Тип" type="select" value={typeSelect || null}
                                                            popupMatchSelectWidth={false}
                                                            optionRender={({ data }) => (
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                                    {data.icon}
                                                                    <span>{data.title}</span>
                                                                </div>
                                                            )}
                                                            options={claimTypeOptions.map(option => ({
                                                                value: option.value,
                                                                icon: option.icon,
                                                                title: option.title,
                                                                label: <Tooltip title={option.title}>
                                                                    <span className="sk-claim-type-filter-icon" aria-label={option.title} role="img">{option.icon}</span>
                                                                </Tooltip>,
                                                                disabled: option.disabled,
                                                            }))}
                                                            onChange={selectClaimType} /> : 'Тип'}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        {textHeading('Сотрудник', columnFilters.filterUserName, columnFilters.setFilterUserName, 'Имя сотрудника')}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        {optionHeading('Статус', columnFilters.filterStatus, columnFilters.setFilterStatus, claimStatuses)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        {dateHeading('Начало', 0)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        {dateHeading('Конец', 1)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div title={isMainTheme ? undefined : 'количество дней в заявке'}>
                                                        {isMainTheme ? <TableHeaderFilter label="Дней" type="custom"
                                                            value={[columnFilters.filterDurationStart, columnFilters.filterDurationEnd]}
                                                            customControl={<div className="sk-claim-duration-filter">
                                                            <InputNumber min={0} placeholder="От" aria-label="Дней от" value={columnFilters.filterDurationStart ?? null}
                                                                onChange={v => updateColumnFilter(columnFilters.setFilterDurationStart, v)} />
                                                            <InputNumber min={0} placeholder="До" aria-label="Дней до" value={columnFilters.filterDurationEnd ?? null}
                                                                onChange={v => updateColumnFilter(columnFilters.setFilterDurationEnd, v)} />
                                                        </div>} /> : 'Дней'}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        {textHeading('Инфо', columnFilters.filterReason, columnFilters.setFilterReason, 'Поиск по описанию')}
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        id
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        {optionHeading('Исп', columnFilters.filterShowEvaluated, columnFilters.setFilterShowEvaluated, evalStatuses)}
                                                    </div>
                                                </div>
                                                <div>
                                                    <Tooltip title={"Количество наземных поездок"}>
                                                        <div style={{textAlign: 'center'}}>
                                                            🚎
                                                        </div>
                                                    </Tooltip>
                                                </div>
                                                <div>
                                                    <Tooltip title={"Количество подземных поездок"}>
                                                        <div style={{textAlign: 'center'}}>
                                                            Ⓜ️
                                                        </div>
                                                    </Tooltip>
                                                </div>
                                                <div>
                                                    <div>
                                                        Сумма
                                                    </div>
                                                </div>

                                            </div>


                                        </div>
                                    </ClaimTableHeaderWrapper>
                                    {claimList.map((claim, idx) => (
                                        <ClaimManagerCard
                                            key={`${claim.id}-ClaimManagerCard-${idx}`}
                                            data={claim}
                                            my_id={userData?.user?.id}
                                            on_click={handleOpenInfo}
                                            acl_base={aclBase}
                                            selected={claim.id === selectedClaimId}
                                            on_approve={handleApproveEvent}
                                            on_decline={handleDeclineEvent}
                                            on_edit={handleEditEvent}
                                            on_get_back={handleGetBackEvent}
                                            current_user={userData?.user}
                                        />
                                    ))}
                                </div>
                                {isMainTheme && (
                                    <div className="sk-claims-table-pagination ui-pagination">
                                        <Pagination
                                            current={page}
                                            pageSize={onPage}
                                            total={total}
                                            showTotal={count => `Всего: ${count}`}
                                            showQuickJumper
                                            showSizeChanger
                                            pageSizeOptions={[30, 60, 100, 200, 300]}
                                            onChange={(nextPage, nextSize) => {
                                                setOnPage(nextSize);
                                                setPage(nextSize === onPage ? nextPage : 1);
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        </Spin>
                    </Content>
                </Layout>
            </Layout>

            {/*<div style={{padding: '6px'}} className={'sk-mw-1400'}>*/}
            {/*<br/>*/}
            {/*<div className={'sk-usp-layout-container'}>
                        <div>
                            <div
                                style={{fontSize: '16px', fontWeight: '500', padding: '16px 0px'}}
                            >Менеджер пользовательских заявок
                            </div>
                        </div>

                        <div className="sk-flex-space">

                             <div className={`sk-claiman-type-selector`}>
                                {claimTypeOptions.map(option => (
                                    <div
                                    key={option.value === null ? 'all' : option.value}
                                    className={`sk-claiman-typeselect-item ${typeSelect === option.value ? 'sk-active' : ''}`}
                                    onMouseDown={(ev)=>{handleSetTypeSelect(ev, option.value)}}
                                    style={{ background: option.background }}
                                    >
                                    <div>
                                        <span className="sk-claim-select-icon">{option.icon}</span>
                                        <span>{option.label}</span>
                                    </div>
                                    </div>
                                ))}
                            </div>
                            <div>
                                {claimTypes.length > 0 && (

                                    <Dropdown
                                        menu={menuProps}
                                        onClick={handleEditorOpen}
                                    >
                                        <Button
                                            icon={<PlusOutlined/>}
                                            type={'primary'}
                                        >
                                            Создать заявку
                                        </Button>
                                    </Dropdown>
                                )}
                            </div>
                        </div>
                    </div>*/}
            {/*<div className={'sk-usp-layout-container'}>
                        <div className="sk-usp-filter-col">
                            <Affix offsetTop={0}>

                                <ClaimManagerSidebar
                                    user_list={baseUserList}
                                    depart_list={departList}
                                    company_list={userData?.companies}
                                    on_change_filter={handleFilterChanged}
                                />
                            </Affix>
                        </div>


                        <div>
                            <div className={'sk-flex-space'}>
                                <div className="sk-flex">
                                    <Pagination
                                        showSizeChanger
                                        onShowSizeChange={onShowSizeChange}
                                        defaultCurrent={1}
                                        total={total}
                                        onChange={handleSetPage}
                                        defaultPageSize={30}
                                        pageSizeOptions={[30, 60, 100, 200, 300]}
                                        locale={{
                                            items_per_page: 'на странице',
                                            jump_to: 'Перейти',
                                            jump_to_confirm: 'OK',
                                            page: 'Страница'
                                        }}
                                    />
                                    <span className="sk-antipager-total">Всего найдено: {total}</span>
                                </div>
                                <div className="sk-flex-space">
                                    <Button color="default" variant={showOnlyMine ? "solid" : "filled"}
                                            onClick={() => {
                                                setShowOnlyCrew(false);
                                                setShowOnlyMine(!showOnlyMine)
                                            }}
                                    >Мои заявки</Button>
                                    <Button color="default" variant={showOnlyCrew ? "solid" : "filled"}
                                            onClick={() => {
                                                setShowOnlyCrew(!showOnlyCrew);
                                                setShowOnlyMine(false)
                                            }}
                                    >Мои сотрудники</Button>
                                </div>
                            </div>

                            <br/>

                            <div className="sk-usp-content-col">
                                <div className={'sk-arche-stack'}>
                                    <Affix offsetTop={0}>
                                        <div className="sk-clamen-headerrow">
                                            <div className={'sk-clamen-card'}>
                                                <div>
                                                    <div>
                                                        id
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        Сотрудник
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        Инфо
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        Начало
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        Конец
                                                    </div>
                                                </div>
                                                <div>
                                                    <div title="количество дней в заявке">
                                                        дней
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        id
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        утв
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>
                                                        исп
                                                    </div>
                                                </div>
                                                <div>
                                                    <div>

                                                    </div>
                                                </div>

                                            </div>


                                        </div>
                                    </Affix>
                                    {claimList.map((claim, idx) => (
                                        <ClaimManagerCard
                                            key={`${claim.id}-ClaimManagerCard-${idx}`}
                                            data={claim}
                                            my_id={userData?.user?.id}
                                            on_click={handleOpenInfo}
                                            acl_base={aclBase}
                                            selected={claim.id === selectedClaimId}
                                            on_approve={handleApproveEvent}
                                            on_decline={handleDeclineEvent}
                                            on_edit={handleEditEvent}
                                            on_get_back={handleGetBackEvent}
                                        />
                                    ))}


                                </div>
                            </div>


                        </div>
                    </div>*/}
            {/*</div>*/}

            <ClaimEditorDrawer
                data={editedClaim}
                mode={editorMode}
                acl_base={aclBase}
                user_list={userList}
                opened={editorOpened}
                claim_type={formType}
                on_close={handleCloseEditor}

                claim_types={claimTypes}
                on_send={handleSaveClaim}
                my_id={userData?.user?.id}
                on_get_back={handleGetBackEvent}
                on_approve={handleApproveEvent}
                on_decline={handleDeclineEvent}
                current_user={userData?.user}
                current_acls={userData?.acls}
            />

            {canUpdatePrices() && (
                <TransportPriceModal isOpenTransportPopup={isOpenTransportPopup}
                                     setIsOpenTransportPopup={setIsOpenTransportPopup}
                                     updateCurrentPrices={get_transport_price}
                />
            )}
        </div>
    )
}

export default ClaimManagerPage;
