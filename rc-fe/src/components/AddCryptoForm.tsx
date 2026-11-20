import {useRef, useState} from "react";
import {Button, Card, Form} from "react-bootstrap";
import AsyncSelect from "react-select/async";
import {components} from "react-select";
import type {
    GroupBase,
    OptionProps,
    SelectInstance,
    SingleValueProps,
    StylesConfig,
    ThemeConfig,
} from "react-select";
import {LOGGING} from '../state/store';
import {addCrypto, clearNewCryptoNameError} from '../state/cryptos';
import {useAppSelector} from "../state/hooks";
import type {CoinSearchResult, Crypto, Theme} from '../types';

const {Option} = components

interface CryptoOption {
    value: string;
    symbol: string;
    name: string;
    label: string;
    logo?: string;
    icon?: string;
}

let allCryptos: CryptoOption[] = [];

const filterCryptos = (inputValue: string): CryptoOption[] => {
    return allCryptos.filter((i) =>
        i.label.toLowerCase().includes(inputValue.toLowerCase())
    );
};

let waitToLoadOptions: ReturnType<typeof setTimeout> | undefined;
const loadOptions = (inputValue: string, callback: (options: CryptoOption[]) => void) => {
    clearTimeout(waitToLoadOptions);

    waitToLoadOptions = setTimeout(() => {
        fetch('https://api.coingecko.com/api/v3/search?query=' + inputValue)
            .then((response) => {
                response.json().then((data: { coins: CoinSearchResult[] }) => {
                    allCryptos = data.coins.map(item => {
                        return {
                            value: item.symbol,
                            symbol: item.symbol,
                            name: item.name,
                            label: `${item.name} ${item.symbol}`,
                            logo: item.large,
                            icon: item.thumb
                        }
                    });
                    callback(filterCryptos(inputValue));
                }).catch(() => {
                    callback(filterCryptos(inputValue))
                })
            })
    }, 1000);
};

const selectBoxStyles: Record<Theme, StylesConfig<CryptoOption, false>> = {
    light: {
        control: (provided, state) => ({
            ...provided,
            borderRadius: '0.375rem',
            boxShadow: state.isFocused ? '0 0 0 0.25rem rgba(13, 110, 253, 0.25)' : undefined,
            borderColor: state.isFocused ? '#86b7fe' : '#ced4da',
            ':hover': {
                borderColor: '#ced4da',
            }
        }),
        dropdownIndicator: (provided) => ({
            ...provided,
            color: '#7d878f'
        }),
        placeholder: (provided) => ({
            ...provided,
            color: '#6c757d'
        }),
    },
    dark: {
        control: (provided, state) => ({
            ...provided,
            borderColor: '#101010',
            borderRadius: '0.375rem',
            boxShadow: state.isFocused ? '0 0 0 0.25rem rgba(13, 110, 253, 0.25)' : undefined,
            ':hover': {
                borderColor: '#101010',
            }
        }),
        placeholder: (provided) => ({
            ...provided,
            color: '#e9ecef'
        }),
        dropdownIndicator: (provided) => ({
            ...provided,
            color: '#adb5bd'
        }),
        indicatorSeparator: (provided) => ({
            ...provided,
            backgroundColor: '#6c757d'
        }),
        noOptionsMessage: (provided) => ({
            ...provided,
            color: '#adb5bd'
        }),
        loadingMessage: (provided) => ({
            ...provided,
            color: '#adb5bd'
        }),
        singleValue: (provided) => ({
            ...provided,
            color: '#e9ecef'
        }),
    }
}

const selectBoxThemes: Record<Theme, ThemeConfig> = {
    light: (theme) => ({...theme}),
    dark: (theme) => ({
        ...theme,
        colors: {
            ...theme.colors,
            primary: 'gray',
            primary25: '#602d02',
            neutral0: '#151515',
            neutral5: 'hsl(0,0%,12%)',
            neutral10: 'hsl(0,0%,15%)',
            neutral20: 'hsl(0, 0%, 20%)',
            neutral30: 'hsl(0, 0%, 30%)',
            neutral40: 'hsl(0, 0%, 40%)',
            neutral50: 'hsl(0, 0%, 50%)',
            neutral60: 'hsl(0, 0%, 60%)',
            neutral70: 'hsl(0, 0%, 70%)',
            neutral80: 'hsl(0, 0%, 80%)',
            neutral90: 'hsl(0, 0%, 90%)',
        },
    })
};

const CustomSelectOption = (props: OptionProps<CryptoOption, false>) => {
    return (
        <Option {...props} className={'dropdown-option'}>
      <span className="d-flex align-items-center">
        <img src={props.data.icon} alt='' className='me-2'/>
        <span>{props.data.name} <sup>{props.data.symbol}</sup></span>
      </span>
        </Option>
    )
};

const CustomSingleValue = (props: SingleValueProps<CryptoOption, false>) => {
    return (
        <components.SingleValue {...props}>
      <span className="d-flex align-items-center">
        <img src={props.data.icon} alt='' className='me-2'/>
        <span>{props.data.name} <sup>{props.data.symbol}</sup></span>
      </span>
        </components.SingleValue>
    )
};

function AddCryptoForm() {
    const theme = useAppSelector((state) => state.theme.theme);
    const newCryptoNameError = useAppSelector((state) => state.page.newCryptoNameError);
    const addCryptoForm = useRef<HTMLFormElement>(null);
    const cryptoNameInput = useRef<SelectInstance<CryptoOption, false, GroupBase<CryptoOption>>>(null); //todo see if we can get rid of these refs

    const [selectedCrypto, setSelectedCrypto] = useState('');
    const [address, setAddress] = useState('');

    const saveCrypto = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;

        if (selectedCrypto === '' || address.trim() === '') {
            return false
        }

        // allCryptos is a module-level cache replaced by every new search, so
        // the option selected a moment ago may no longer be present; bail out
        // instead of crashing (same treatment as an empty form)
        const selectedOption = cryptoNameInput.current!.getValue()[0];
        const cryptoFromDropdown = selectedOption
            ? allCryptos.find((item) => item.value === selectedOption.value)
            : undefined;
        if (LOGGING) console.log(cryptoFromDropdown);
        if (!cryptoFromDropdown) {
            return false
        }

        const crypto: Crypto = {
            id: `${Date.now()}`,
            name: cryptoFromDropdown.name,
            symbol: cryptoFromDropdown.symbol,
            address: address,
            logo: cryptoFromDropdown.logo,
            icon: cryptoFromDropdown.icon,
        }

        const cryptoAdding = await addCrypto(crypto);
        if (cryptoAdding !== false) {
            cryptoNameInput.current!.clearValue();
            setSelectedCrypto('');
            setAddress('');
            form.reset();
        }
    }

    const handleInputChange = (newValue: string) => {
        const inputValue = newValue;
        clearNewCryptoNameError();
        return inputValue;
    };

    return (
        <Card className='mb-4'
              bg={theme}
              text={theme === 'light' ? 'dark' : 'white'}
        >
            <Card.Header as='h5' className='text-center'>New crypto</Card.Header>
            <Card.Body>
                <Form ref={addCryptoForm}
                      className="add-crypto-form"
                      onSubmit={saveCrypto}
                >
                    <AsyncSelect
                        className='react-select'
                        ref={cryptoNameInput}
                        styles={selectBoxStyles[theme]}
                        theme={selectBoxThemes[theme]}
                        noOptionsMessage={() => {
                            return 'Start typing'
                        }}
                        placeholder='Name or code'
                        cacheOptions
                        loadOptions={loadOptions}
                        defaultOptions={false}
                        onInputChange={handleInputChange}
                        onChange={(selectedCrypto) => {
                            if (selectedCrypto) {
                                setSelectedCrypto(selectedCrypto.symbol)
                            }
                        }}
                        components={{
                            Option: CustomSelectOption,
                            SingleValue: CustomSingleValue
                        }}
                    />

                    {newCryptoNameError === '' ? '' : (
                        <Form.Text className={'text-danger text-start text-input-error d-block mb-3 ps-2'}>
                            {newCryptoNameError}
                        </Form.Text>
                    )}

                    <Form.Control
                        placeholder='Receiving address'
                        type="text"
                        className={'mt-3'}
                        value={address}
                        onInput={(e) => {
                            setAddress(e.currentTarget.value.trim())
                        }}
                    />

                    <div className='text-center'>
                        <Button
                            variant="success"
                            className={'mt-3'}
                            type='submit'
                            disabled={selectedCrypto === '' || address === ''}
                        >Add</Button>
                    </div>
                </Form>
            </Card.Body>
        </Card>
    );
}

export default AddCryptoForm;
